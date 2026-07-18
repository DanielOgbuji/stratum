import * as React from "react"
import type {
  PDFDocumentProxy,
  ResolvedOutlineItem,
} from "~/hooks/use-stratum-viewer"
import type { HighlightRequest } from "~/hooks/viewer/engine/pdf-highlight"
import { useAiChatState } from "~/hooks/ai/use-ai-chat-state"

interface UseAiAssistantSessionParams {
  pdfDocument: PDFDocumentProxy | null
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  onPageSelect: (page: number) => void
  isOpen: boolean
  onHighlightChange?: (highlight: HighlightRequest) => void
  searchDocument?: (query: string) => Promise<{ page: number; hits: number }[]>
  replyLevel?: "default" | "high" | "max"
  onReplyLevelChange?: (level: "default" | "high" | "max") => void
  onRestoreContextSnippets?: (snippets: { page: number; text: string }[]) => void
}

interface DocumentWithFingerprint {
  fingerprint?: string
  fingerprints?: string[]
}

export function useAiAssistantSession({
  pdfDocument,
  currentPage,
  pageCount,
  outline,
  onPageSelect,
  isOpen,
  onHighlightChange,
  searchDocument,
  replyLevel: _replyLevel,
  onReplyLevelChange: _onReplyLevelChange,
  onRestoreContextSnippets,
}: UseAiAssistantSessionParams) {
  const documentFingerprint = React.useMemo(
    () => getDocumentFingerprint(pdfDocument),
    [pdfDocument]
  )

  const chat = useAiChatState({
    pdfDocument,
    currentPage,
    pageCount,
    outline,
    onPageSelect,
    documentFingerprint,
    searchDocument,
    onRestoreContextSnippets,
  })

  const lastHighlightRef = React.useRef<HighlightRequest>(null)

  React.useEffect(() => {
    if (!onHighlightChange) return

    const last = lastHighlightRef.current
    const active = chat.activeHighlight
    const changed = active?.text !== last?.text || active?.page !== last?.page

    if (changed) {
      lastHighlightRef.current = active
      onHighlightChange(active)
    }
  }, [chat.activeHighlight, onHighlightChange])

  React.useEffect(() => {
    if (!isOpen) {
      chat.stopSpeaking()
      chat.stopListening()
    }
  }, [isOpen, chat, chat.stopListening, chat.stopSpeaking])

  return chat
}

function getDocumentFingerprint(pdfDocument: PDFDocumentProxy | null) {
  if (!pdfDocument) return null

  const doc = pdfDocument as unknown as DocumentWithFingerprint
  if (doc.fingerprints && doc.fingerprints.length > 0) {
    return doc.fingerprints[0]
  }

  return doc.fingerprint ?? null
}
