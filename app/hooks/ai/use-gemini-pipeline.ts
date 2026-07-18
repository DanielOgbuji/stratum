import { useCallback } from "react"
import type { PDFDocumentProxy, ResolvedOutlineItem } from "~/hooks/use-stratum-viewer"
import type { Message, ResponseJson } from "~/hooks/ai/use-ai-messages"
import { saveMessage } from "~/lib/ai-history-db"
import { type ChatMessage, type Step } from "~/lib/db"
import { executeWithRetry } from "~/lib/ai/gemini-retry-loop"
import {
  fetchSearchPages,
  executeRetryAttempt,
  handleRetryLoop,
  handleSuccess,
  executeSingleAttempt,
} from "~/lib/ai/gemini-context-enrichment"

interface UseGeminiPipelineProps {
  pdfDocument: PDFDocumentProxy | null
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  documentFingerprint: string | null
  speechEnabled: boolean
  onSpeakResponse: (text: string, steps?: Step[]) => void
  exitStepper: () => void
  startStepper: (steps: Step[]) => void
  messages: Message[]
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>
  setInputText: (text: string) => void
  isLoading: boolean
  setIsLoading: (loading: boolean) => void
  activeVisualPages: number[]
  setActiveVisualPages: (pages: number[]) => void
  setReferencedPages: (pages: number[]) => void
  pinnedPages: number[]
  setPinnedPages: (pages: number[]) => void
  conversationMemory: React.RefObject<string>
  resetMemory: () => void
  trimSlidingWindow: (msgs: Message[], usePruned: boolean) => Message[]
  compressOldMessages: (history: Message[]) => void
  SLIDING_WINDOW: number
  extractPageText: (pageNum: number) => Promise<string | null>
  searchPages: (query: string, signal?: AbortSignal, allowedPages?: number[]) => Promise<{ page: number; score: number }[]>
  abortControllerRef: { current: AbortController | null }
  replyLevel: "default" | "high" | "max"
}

export function useGeminiPipeline({
  pdfDocument,
  currentPage,
  pageCount,
  outline,
  documentFingerprint,
  speechEnabled,
  onSpeakResponse,
  exitStepper,
  startStepper,
  messages,
  setMessages,
  setInputText,
  isLoading,
  setIsLoading,
  activeVisualPages,
  setActiveVisualPages,
  setReferencedPages,
  pinnedPages,
  setPinnedPages,
  conversationMemory,
  resetMemory,
  trimSlidingWindow,
  compressOldMessages,
  SLIDING_WINDOW,
  extractPageText,
  searchPages,
  abortControllerRef,
  replyLevel,
}: UseGeminiPipelineProps) {

  const fetchSearchPagesCb = useCallback(
    (responseJson: ResponseJson, uniquePages: number[]) =>
      fetchSearchPages(responseJson, uniquePages, searchPages, {
        pdfDocument, outline, pageCount, extractPageText, documentFingerprint,
      }),
    [pdfDocument, outline, pageCount, searchPages, extractPageText, documentFingerprint]
  )

  const executeRetryAttemptCb = useCallback(
    (responseJson: ResponseJson, opts: Parameters<typeof executeRetryAttempt>[1]) =>
      executeRetryAttempt(responseJson, opts, {
        extractPageText, outline, currentPage, pageCount, pdfDocument, conversationMemory, setReferencedPages, abortControllerRef, replyLevel,
      }),
    [extractPageText, outline, currentPage, pageCount, pdfDocument, conversationMemory, setReferencedPages, abortControllerRef, replyLevel]
  )

  const handleRetryLoopCb = useCallback(
    (responseJson: ResponseJson, opts: Parameters<typeof handleRetryLoop>[1]) =>
      handleRetryLoop(responseJson, opts, {
        fetchSearchPages: fetchSearchPagesCb, executeRetryAttempt: executeRetryAttemptCb, setMessages, pageCount,
      }),
    [fetchSearchPagesCb, executeRetryAttemptCb, setMessages, pageCount]
  )

  const handleSuccessCb = useCallback(
    (responseJson: ResponseJson, uniquePages: number[], pagesToCapture: number[], currentSessionId: string | null) =>
      handleSuccess(responseJson, uniquePages, pagesToCapture, currentSessionId, {
        documentFingerprint, speechEnabled, onSpeakResponse, startStepper, setMessages,
      }),
    [documentFingerprint, speechEnabled, onSpeakResponse, startStepper, setMessages]
  )

  const executeSingleAttemptCb = useCallback(
    (text: string, usePrunedHistory: boolean, searchTimedOutRef: { value: boolean }, currentSessionId: string | null) =>
      executeSingleAttempt(text, usePrunedHistory, searchTimedOutRef, currentSessionId, {
        currentPage, pageCount, outline, pinnedPages, activeVisualPages,
        extractPageText, searchPages, pdfDocument, documentFingerprint,
        messages, trimSlidingWindow, compressOldMessages, SLIDING_WINDOW,
        conversationMemory, setReferencedPages, setPinnedPages, setActiveVisualPages,
        abortControllerRef, handleRetryLoop: handleRetryLoopCb, handleSuccess: handleSuccessCb, replyLevel,
      }),
    [currentPage, pageCount, outline, pinnedPages, activeVisualPages, extractPageText,
     searchPages, pdfDocument, documentFingerprint, messages, trimSlidingWindow,
     compressOldMessages, handleRetryLoopCb, handleSuccessCb,
     SLIDING_WINDOW, conversationMemory, setActiveVisualPages, setPinnedPages, setReferencedPages, abortControllerRef, replyLevel]
  )

  const sendMessage = useCallback(
    async (text: string, currentSessionId: string | null, rawInputText?: string, contextSnippets?: { page: number; text: string }[]) => {
      if (!text.trim() || isLoading) return
      if (!documentFingerprint) return

      console.debug(`[QuesterChat] sendMessage triggered | Query: "${text}"`)
      exitStepper()
      abortControllerRef.current = new AbortController()

      let userDbMsg: ChatMessage | undefined
      if (currentSessionId && documentFingerprint) {
        userDbMsg = await saveMessage({ documentId: documentFingerprint, sessionId: currentSessionId, role: "user", content: text })
      }
      setMessages((prev) => [...prev, {
        id: userDbMsg?.id, role: "user", content: text, timestamp: new Date(),
        rawInputText, contextSnippets,
      }])
      setInputText("")
      setIsLoading(true)

      try {
        const searchTimedOutRef = { value: false }
        await executeWithRetry({
          executeAttempt: (usePrunedHistory) => executeSingleAttemptCb(text, usePrunedHistory, searchTimedOutRef, currentSessionId),
          onRetry: () => {
            resetMemory()
            setMessages((prev) => prev.slice(-2))
          },
        })
      } catch (error: unknown) {
        if (error instanceof Error && error.name === "AbortError") {
          console.debug("[QuesterChat] Generation aborted by user")
          return
        }
        console.error("AI chat failed:", error)
        setMessages((prev) => [
          ...prev,
          { role: "model", content: "Sorry, I encountered an error communicating with the server.", timestamp: new Date() },
        ])
      } finally {
        setIsLoading(false)
        abortControllerRef.current = null
      }
    },
    [documentFingerprint, exitStepper, isLoading, executeSingleAttemptCb, setMessages, setInputText, setIsLoading, abortControllerRef, resetMemory]
  )

  const abortGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    setIsLoading(false)
  }, [setIsLoading, abortControllerRef])

  return {
    sendMessage,
    abortGeneration,
  }
}
