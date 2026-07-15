import { useEffect, useCallback, useRef } from "react"
import { compressMessages } from "~/lib/ai/quester-prompts"
import type { Message } from "./use-ai-messages"

const SLIDING_WINDOW = 8

export function useConversationMemory(currentSessionId: string | null) {
  const conversationMemoryRef = useRef("")
  const lastCompressedCountRef = useRef(0)
  const sessionIdRef = useRef(currentSessionId)

  // Reset memory on session switch
  useEffect(() => {
    sessionIdRef.current = currentSessionId
    conversationMemoryRef.current = ""
    lastCompressedCountRef.current = 0
  }, [currentSessionId])

  const trimSlidingWindow = useCallback(
    (msgs: Message[], usePruned: boolean): Message[] => {
      if (usePruned) return msgs.length > 0 ? msgs.slice(-1) : []
      return msgs.length > SLIDING_WINDOW ? msgs.slice(-SLIDING_WINDOW) : msgs
    },
    []
  )

  const compressOldMessages = useCallback(
    (msgs: Message[]) => {
      const compressibleCount = msgs.length - SLIDING_WINDOW
      if (compressibleCount <= lastCompressedCountRef.current) return
      const newDropped = msgs.slice(lastCompressedCountRef.current, compressibleCount)
      const compressed = compressMessages(newDropped)
      conversationMemoryRef.current = conversationMemoryRef.current
        ? conversationMemoryRef.current + "\n---\n" + compressed
        : compressed
      lastCompressedCountRef.current = compressibleCount
      if (conversationMemoryRef.current.length > 1000) {
        conversationMemoryRef.current = conversationMemoryRef.current.slice(-1000)
      }
    },
    []
  )

  const resetMemory = useCallback(() => {
    conversationMemoryRef.current = ""
    lastCompressedCountRef.current = 0
  }, [])

  return {
    conversationMemory: conversationMemoryRef,
    SLIDING_WINDOW,
    trimSlidingWindow,
    compressOldMessages,
    resetMemory,
  }
}
