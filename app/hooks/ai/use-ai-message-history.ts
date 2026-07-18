import { useState, useEffect, useCallback } from "react"
import { type Message } from "~/hooks/ai/use-ai-messages"
import {
  loadHistory,
  clearSessionHistory,
} from "~/lib/ai-history-db"
import { deleteRevertedMessagesFromDb } from "~/lib/ai-history-utils"

interface UseAiMessageHistoryProps {
  currentSessionId: string | null
  resetMemory: () => void
  setInputText: (text: string) => void
  onAbort?: () => void
  setIsLoading: (loading: boolean) => void
  onRestoreContextSnippets?: (snippets: { page: number; text: string }[]) => void
}

export function useAiMessageHistory({
  currentSessionId,
  resetMemory,
  setInputText,
  onAbort,
  setIsLoading,
  onRestoreContextSnippets,
}: UseAiMessageHistoryProps) {
  const [messages, setMessages] = useState<Message[]>([])

  useEffect(() => {
    if (!currentSessionId) return
    void loadHistory(currentSessionId).then((history) => {
      if (history.length > 0) {
        setMessages(
          history.map((h) => ({
            id: h.id,
            role: h.role,
            content: h.content,
            timestamp: new Date(h.timestamp),
            model: h.model,
            keyName: h.keyName,
            sources: h.sources,
            steps: h.steps,
          }))
        )
      } else {
        setMessages([
          {
            role: "model",
            content:
              "Hello! I am Quester, your AI Assistant. Speak or type your question about the document, or ask me to turn pages.",
            timestamp: new Date(),
          },
        ])
      }
    })
  }, [currentSessionId])

  const clearMessages = useCallback(async () => {
    if (!currentSessionId) return
    await clearSessionHistory(currentSessionId)
    resetMemory()
    setMessages([
      {
        role: "model",
        content: "Chat history cleared. How can I help you today?",
        timestamp: new Date(),
      },
    ])
  }, [currentSessionId, resetMemory])

  const revertToMessage = useCallback(
    async (index: number) => {
      if (index < 0 || index >= messages.length) return
      const targetMessage = messages[index]
      if (targetMessage.role !== "user") return

      onAbort?.()

      const remainingMessages = messages.slice(0, index)
      setInputText(targetMessage.rawInputText ?? targetMessage.content)
      if (targetMessage.contextSnippets?.length) {
        onRestoreContextSnippets?.(targetMessage.contextSnippets)
      }

      if (remainingMessages.length > 0) {
        setMessages(remainingMessages)
      } else {
        setMessages([
          {
            role: "model",
            content:
              "Hello! I am Quester, your AI Assistant. Speak or type your question about the document, or ask me to turn pages.",
            timestamp: new Date(),
          },
        ])
      }

      setIsLoading(false)

      if (currentSessionId) {
        await deleteRevertedMessagesFromDb(currentSessionId, targetMessage)
      }
    },
    [messages, currentSessionId, setInputText, onAbort, setIsLoading, onRestoreContextSnippets]
  )

  return {
    messages,
    setMessages,
    clearMessages,
    revertToMessage,
  }
}
