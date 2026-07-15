import { useState, useCallback, useRef } from "react"
import type {
  PDFDocumentProxy,
  ResolvedOutlineItem,
} from "~/hooks/use-stratum-viewer"
import { type Step } from "~/lib/db"
import { usePdfText } from "~/hooks/viewer/use-pdf-text"
import { useChatSessions } from "~/hooks/ai/use-chat-sessions"
import { useAiPageTracking } from "~/hooks/ai/use-ai-page-tracking"
import { useConversationMemory } from "~/hooks/ai/use-conversation-memory"
import { useAiMessageHistory } from "~/hooks/ai/use-ai-message-history"
import { useGeminiPipeline } from "~/hooks/ai/use-gemini-pipeline"

export interface Message {
  id?: number
  role: "user" | "model"
  content: string
  timestamp: Date
  steps?: Step[]
  model?: string
  keyName?: string
  sources?: { page: number; hasImage: boolean }[]
}

export interface ResponseJson {
  text: string
  steps?: Step[]
  requestImage?: { page: number; reason: string }
  requestPages?: { pages: number[]; reason: string }
  requestSearch?: { query: string }
}

interface UseAiMessagesProps {
  pdfDocument: PDFDocumentProxy | null
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  onPageSelect: (page: number) => void
  documentFingerprint: string | null
  speechEnabled: boolean
  onSpeakResponse: (text: string, steps?: Step[]) => void
  exitStepper: () => void
  startStepper: (steps: Step[]) => void
  searchDocument?: (query: string, signal?: AbortSignal) => Promise<{ page: number; hits: number }[]>
}

export function useAiMessages({
  pdfDocument,
  currentPage,
  pageCount,
  outline,
  onPageSelect: _onPageSelect,
  documentFingerprint,
  speechEnabled,
  onSpeakResponse,
  exitStepper,
  startStepper,
  searchDocument,
}: UseAiMessagesProps) {
  const [inputText, setInputText] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const abortControllerRef = useRef<AbortController | null>(null)

  const tracking = useAiPageTracking()
  const { extractPageText, searchPages } = usePdfText(pdfDocument, searchDocument)

  const messagesRef = useRef<Message[]>([])

  const sessionsState = useChatSessions({
    documentFingerprint,
    messages: () => messagesRef.current,
    onSessionChange: exitStepper,
  })

  const memory = useConversationMemory(sessionsState.currentSessionId)

  const history = useAiMessageHistory({
    currentSessionId: sessionsState.currentSessionId,
    resetMemory: memory.resetMemory,
    setInputText,
    onAbort: () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
        abortControllerRef.current = null
      }
    },
    setIsLoading,
  })

  messagesRef.current = history.messages

  const pipeline = useGeminiPipeline({
    pdfDocument,
    currentPage,
    pageCount,
    outline,
    documentFingerprint,
    speechEnabled,
    onSpeakResponse,
    exitStepper,
    startStepper,
    messages: history.messages,
    setMessages: history.setMessages,
    setInputText,
    isLoading,
    setIsLoading,
    activeVisualPages: tracking.activeVisualPages,
    setActiveVisualPages: tracking.setActiveVisualPages,
    setReferencedPages: tracking.setReferencedPages,
    pinnedPages: tracking.pinnedPages,
    setPinnedPages: tracking.setPinnedPages,
    conversationMemory: memory.conversationMemory,
    resetMemory: memory.resetMemory,
    trimSlidingWindow: memory.trimSlidingWindow,
    compressOldMessages: memory.compressOldMessages,
    SLIDING_WINDOW: memory.SLIDING_WINDOW,
    extractPageText,
    searchPages,
    abortControllerRef,
  })

  const sendMessage = useCallback(
    async (text: string) => {
      await pipeline.sendMessage(text, sessionsState.currentSessionId)
    },
    [pipeline, sessionsState.currentSessionId]
  )

  const quickAction = useCallback(
    async (type: "page" | "outline") => {
      if (isLoading) return
      const prompt =
        type === "page"
          ? `Summarize page ${currentPage} of the document.`
          : "Give me an overview of the table of contents and structure of this document."
      await sendMessage(prompt)
    },
    [currentPage, isLoading, sendMessage]
  )

  return {
    messages: history.messages,
    inputText,
    setInputText,
    isLoading,
    sendMessage,
    clearMessages: history.clearMessages,
    quickAction,
    abortGeneration: pipeline.abortGeneration,
    revertToMessage: history.revertToMessage,
    activeVisualPages: tracking.activeVisualPages,
    toggleVisualPage: tracking.toggleVisualPage,
    referencedPages: tracking.referencedPages,
    removeReferencedPage: tracking.removeReferencedPage,
    pinnedPages: tracking.pinnedPages,
    togglePinPage: tracking.togglePinPage,
    sessions: sessionsState.sessions,
    currentSessionId: sessionsState.currentSessionId,
    createNewSession: sessionsState.createNewSession,
    switchSession: sessionsState.switchSession,
    deleteSession: sessionsState.deleteSessionHandler,
    renameSession: sessionsState.renameSessionHandler,
    searchPages,
    extractPageText,
  }
}
