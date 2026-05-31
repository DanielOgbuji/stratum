import * as React from "react"
import type { PDFDocumentProxy, ResolvedOutlineItem } from "~/hooks/use-stratum-viewer"
import { useAiChatState } from "~/hooks/ai/use-ai-chat-state"
import { AIAssistantTrigger } from "~/components/viewer/ai/ai-assistant-trigger"
import { AIChatPanel } from "~/components/viewer/ai/ai-chat-panel"

interface AIAssistantContainerProps {
  pdfDocument: PDFDocumentProxy | null
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  onPageSelect: (page: number) => void
  isToolbarHidden: boolean
  onHighlightChange?: (highlight: { text: string; page: number } | null) => void
  isOpen: boolean
  onClose: () => void
}

interface DocumentWithFingerprint {
  fingerprint?: string
  fingerprints?: string[]
}

export function AIAssistantContainer({
  pdfDocument,
  currentPage,
  pageCount,
  outline,
  onPageSelect,
  isToolbarHidden,
  onHighlightChange,
  isOpen,
  onClose,
}: AIAssistantContainerProps) {
  // Extract unique document identifier for DB logs persistence
  const documentFingerprint = React.useMemo(() => {
    if (!pdfDocument) return null
    const doc = pdfDocument as unknown as DocumentWithFingerprint
    if (doc.fingerprints && doc.fingerprints.length > 0) {
      return doc.fingerprints[0]
    }
    return doc.fingerprint || null
  }, [pdfDocument])

  const chat = useAiChatState({
    pdfDocument,
    currentPage,
    pageCount,
    outline,
    onPageSelect,
    documentFingerprint,
  })

  const { activeHighlight } = chat
  const lastHighlightRef = React.useRef<{ text: string; page: number } | null>(null)

  React.useEffect(() => {
    if (onHighlightChange) {
      const last = lastHighlightRef.current
      const changed =
        activeHighlight?.text !== last?.text ||
        activeHighlight?.page !== last?.page
      
      if (changed) {
        lastHighlightRef.current = activeHighlight
        onHighlightChange(activeHighlight)
      }
    }
  }, [activeHighlight, onHighlightChange])

  // Prevent speech and listening operations when drawer is closed
  React.useEffect(() => {
    if (!isOpen) {
      chat.stopSpeaking()
      chat.stopListening()
    }
  }, [isOpen, chat])

  if (!pdfDocument) return null

  return (
    <AIChatPanel
      isOpen={isOpen}
      onClose={onClose}
      isToolbarHidden={isToolbarHidden}
      messages={chat.messages}
      inputText={chat.inputText}
      setInputText={chat.setInputText}
      isLoading={chat.isLoading}
      isListening={chat.isListening}
      speechError={chat.speechError}
      speechEnabled={chat.speechEnabled}
      setSpeechEnabled={chat.setSpeechEnabled}
      isVoiceSupported={chat.isVoiceSupported}
      onToggleListening={chat.toggleListening}
      onSendMessage={chat.sendMessage}
      onClearChat={chat.clearChat}
      onQuickAction={chat.quickAction}
      hasOutline={Boolean(outline && outline.length > 0)}
      currentPage={currentPage}
      pinnedPages={chat.pinnedPages}
      onTogglePinPage={chat.togglePinPage}
      pageCount={pageCount}
      outline={outline}
      steps={chat.steps}
      currentStepIndex={chat.currentStepIndex}
      isAutoplayActive={chat.isAutoplayActive}
      autoplayProgress={chat.autoplayProgress}
      onNextStep={chat.nextStep}
      onPrevStep={chat.prevStep}
      onToggleAutoplay={chat.toggleAutoplay}
      onExitStepper={chat.exitStepper}
    />
  )
}
export default AIAssistantContainer
