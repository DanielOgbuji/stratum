import type {
  PDFDocumentProxy,
  ResolvedOutlineItem,
} from "~/hooks/use-stratum-viewer"
import { useAiAssistantSession } from "~/hooks/ai/use-ai-assistant-session"
import { AIChatPanel } from "~/components/viewer/ai/ai-chat-panel"

interface AIAssistantContainerProps {
  pdfDocument: PDFDocumentProxy | null
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  onPageSelect: (page: number) => void
  onHighlightChange?: (highlight: { text: string; page: number } | null) => void
  isOpen: boolean
  onClose: () => void
  onDragStart?: (e: React.MouseEvent | React.TouchEvent) => void
  onTouchStart?: (e: React.TouchEvent) => void
}

export function AIAssistantContainer({
  pdfDocument,
  currentPage,
  pageCount,
  outline,
  onPageSelect,
  onHighlightChange,
  isOpen,
  onClose,
  onDragStart,
  onTouchStart,
}: Readonly<AIAssistantContainerProps>) {
  const chat = useAiAssistantSession({
    pdfDocument,
    currentPage,
    pageCount,
    outline,
    onPageSelect,
    isOpen,
    onHighlightChange,
  })

  if (!pdfDocument) return null

  return (
    <AIChatPanel
      isOpen={isOpen}
      onClose={onClose}
      messages={chat.messages}
      inputText={chat.inputText}
      setInputText={chat.setInputText}
      isLoading={chat.isLoading}
      isListening={chat.isListening}
      isTranscribing={chat.isTranscribing}
      speechError={chat.speechError}
      speechEnabled={chat.speechEnabled}
      setSpeechEnabled={chat.setSpeechEnabled}
      isVoiceSupported={chat.isVoiceSupported}
      onToggleListening={chat.toggleListening}
      onCancelListening={() => chat.stopListening(true)}
      onStopListening={() => chat.stopListening(false)}
      onSendMessage={chat.sendMessage}
      onSpeak={chat.speak}
      isSpeakingLoading={chat.isSpeakingLoading}
      isSpeaking={chat.isSpeaking}
      speakingText={chat.speakingText}
      speakingCharIndex={chat.speakingCharIndex}
      onPageSelect={onPageSelect}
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
      onStartStepper={chat.startStepper}
      onDragStart={onDragStart}
      onTouchStart={onTouchStart}
      pdfDocument={pdfDocument}
      activeVisualPages={chat.activeVisualPages}
      toggleVisualPage={chat.toggleVisualPage}
      referencedPages={chat.referencedPages}
      onRemoveReferencedPage={chat.removeReferencedPage}
      isEmbeddingIndexing={chat.isEmbeddingIndexing}
      embeddingIndexedCount={chat.embeddingIndexedCount}
      embeddingTotalCount={chat.embeddingTotalCount}
      // Sessions
      sessions={chat.sessions}
      currentSessionId={chat.currentSessionId}
      onNewSession={chat.createNewSession}
      onSwitchSession={chat.switchSession}
      onDeleteSession={chat.deleteSession}
      onRenameSession={chat.renameSession}
    />
  )
}
export default AIAssistantContainer
