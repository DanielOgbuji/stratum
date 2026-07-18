import { useState, useCallback, useRef, useEffect } from "react"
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
  rawInputText?: string
  contextSnippets?: { page: number; text: string }[]
}

export interface ResponseJson {
  text: string
  steps?: Step[]
  requestImage?: { page: number; reason: string }
  requestPages?: { pages: number[]; reason: string }
  requestSearch?: { query: string }
}

type SearchFn = (query: string, signal?: AbortSignal, allowedPages?: number[]) => Promise<{ page: number; score: number }[]>

async function runHybridSearch(
  query: string,
  documentFingerprint: string | null,
  searchPages: SearchFn,
  opts?: { signal?: AbortSignal; allowedPages?: number[] },
): Promise<{ page: number; score: number }[]> {
  const semanticPromise = documentFingerprint
    ? import("~/lib/ai/chat-context").then(({ semanticSearchPages }) =>
        semanticSearchPages(query, documentFingerprint).catch((error) => {
          console.error("[EmbeddingClient] Semantic search failed:", error)
          return []
        })
      )
    : Promise.resolve([])

  const keywordPromise = searchPages(query, opts?.signal, opts?.allowedPages).catch((error) => {
    console.error("[usePdfText] Keyword search failed:", error)
    return []
  })

  const [semanticHits, keywordHits] = await Promise.all([semanticPromise, keywordPromise])

  const rrfScores: Record<number, number> = {}

  for (const [idx, hit] of semanticHits.entries()) {
    const page = hit.page
    rrfScores[page] = (rrfScores[page] || 0) + 1 / (60 + idx)
  }

  for (const [idx, hit] of keywordHits.entries()) {
    const page = hit.page
    rrfScores[page] = (rrfScores[page] || 0) + 1 / (60 + idx)
  }

  const combined = Object.entries(rrfScores)
    .map(([pageStr, score]) => ({
      page: Number.parseInt(pageStr, 10),
      score,
    }))
    .sort((a, b) => b.score - a.score)

  console.debug(`[HybridSearch] Combined ${semanticHits.length} semantic and ${keywordHits.length} keyword hits into ${combined.length} unified hits:`, combined.slice(0, 10))
  return combined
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
  replyLevel: "default" | "high" | "max"
  onRestoreContextSnippets?: (snippets: { page: number; text: string }[]) => void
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
  replyLevel,
  onRestoreContextSnippets,
}: UseAiMessagesProps) {
  const [inputText, setInputText] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [indexingProgress, setIndexingProgress] = useState<number>(0)
  const abortControllerRef = useRef<AbortController | null>(null)
  const tracking = useAiPageTracking()
  const { extractPageText, searchPages } = usePdfText(pdfDocument, searchDocument)
  const [indexingComplete, setIndexingComplete] = useState(false)
  const runBackgroundIndexing = useCallback(async (fingerprint: string, doc: PDFDocumentProxy, signal: AbortSignal) => {
    try {
      const { getOrBuildPageEmbeddings } = await import("~/lib/ai/chat-context")
      await getOrBuildPageEmbeddings({
        fingerprint,
        pageCount: doc.numPages,
        extractPageText,
        onProgress: (progress) => {
          setIndexingProgress(progress)
          if (progress >= 100) setIndexingComplete(true)
        },
        abortSignal: signal,
      })
    } catch (error) {
      console.error("[useAiMessages] Background indexing error:", error)
    }
  }, [extractPageText])
  useEffect(() => {
    if (documentFingerprint && pdfDocument) {
      setIndexingProgress(0)
      setIndexingComplete(false)
      const controller = new AbortController()
      void runBackgroundIndexing(documentFingerprint, pdfDocument, controller.signal)
      return () => { controller.abort() }
    }
  }, [documentFingerprint, pdfDocument, runBackgroundIndexing])
  const semanticSearchPagesWrapper = useCallback(
    (query: string, signal?: AbortSignal, allowedPages?: number[]) =>
      runHybridSearch(query, documentFingerprint, searchPages, { signal, allowedPages }),
    [documentFingerprint, searchPages]
  )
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
    onAbort: () => abortControllerRef.current?.abort(),
    setIsLoading,
    onRestoreContextSnippets,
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
    searchPages: semanticSearchPagesWrapper,
    abortControllerRef,
    replyLevel,
  })
  const sendMessage = useCallback(
    async (text: string, rawInputText?: string, rawContextSnippets?: { page: number; text: string }[]) => {
      await pipeline.sendMessage(text, sessionsState.currentSessionId, rawInputText, rawContextSnippets)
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
    searchPages: semanticSearchPagesWrapper,
    extractPageText,
    indexingProgress,
    indexingComplete: indexingComplete || indexingProgress >= 100,
  }
}
