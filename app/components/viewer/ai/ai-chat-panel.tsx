import { useAudioAnalyser } from "~/hooks/ai/use-audio-analyser"
import { useAiChatScroll } from "~/hooks/ai/use-ai-chat-scroll"
import { useAiMessageComposer } from "~/hooks/ai/use-ai-message-composer"
import { useAiPageSuggestions } from "~/hooks/ai/use-ai-page-suggestions"
import { type Step } from "~/hooks/ai/use-ai-chat-state"
import type {
  ResolvedOutlineItem,
  PDFDocumentProxy,
} from "~/hooks/use-stratum-viewer"
import { AIChatComposer } from "~/components/viewer/ai/ai-chat-composer"
import { AIChatHeader } from "~/components/viewer/ai/ai-chat-header"
import { AIChatListeningPanel } from "~/components/viewer/ai/ai-chat-listening-panel"
import { AIChatMessages } from "~/components/viewer/ai/ai-chat-messages"
import { AIChatQuickActions } from "~/components/viewer/ai/ai-chat-quick-actions"
import { AIChatStepper } from "~/components/viewer/ai/ai-chat-stepper"
import { AIVisualTray } from "~/components/viewer/ai/ai-visual-tray"
import type {
  AIChatMessage,
  AIQuickAction,
} from "~/components/viewer/ai/ai-chat-types"

interface AIChatPanelProps {
  isOpen: boolean
  onClose: () => void
  messages: AIChatMessage[]
  inputText: string
  setInputText: (text: string) => void
  isLoading: boolean
  isListening: boolean
  speechEnabled: boolean
  setSpeechEnabled: (enabled: boolean) => void
  isVoiceSupported: boolean
  speechError: string | null
  onToggleListening: () => void
  onSendMessage: (text: string) => void
  onClearChat: () => void
  onQuickAction: (type: AIQuickAction) => void
  hasOutline: boolean
  currentPage: number
  pinnedPages: number[]
  onTogglePinPage: (page: number) => void
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  steps: Step[]
  currentStepIndex: number
  isAutoplayActive: boolean
  autoplayProgress: number
  onNextStep: () => void
  onPrevStep: () => void
  onToggleAutoplay: () => void
  onExitStepper: () => void
  onDragStart?: (e: React.MouseEvent | React.TouchEvent) => void
  onTouchStart?: (e: React.TouchEvent) => void
  pdfDocument: PDFDocumentProxy | null
  activeVisualPages: number[]
  toggleVisualPage: (pageNum: number) => void
  referencedPages: number[]
}

export function AIChatPanel({
  isOpen,
  onClose,
  messages,
  inputText,
  setInputText,
  isLoading,
  isListening,
  speechError,
  speechEnabled,
  setSpeechEnabled,
  isVoiceSupported,
  onToggleListening,
  onSendMessage,
  onClearChat,
  onQuickAction,
  hasOutline,
  currentPage,
  pinnedPages,
  onTogglePinPage,
  pageCount,
  outline,
  steps,
  currentStepIndex,
  isAutoplayActive,
  autoplayProgress,
  onNextStep,
  onPrevStep,
  onToggleAutoplay,
  onExitStepper,
  onDragStart,
  onTouchStart,
  pdfDocument,
  activeVisualPages,
  toggleVisualPage,
  referencedPages,
}: Readonly<AIChatPanelProps>) {
  const scrollRef = useAiChatScroll({ messages, isLoading, isListening })
  const waveContainerRef = useAudioAnalyser(isOpen && isListening)
  const {
    showSuggestions,
    suggestions,
    suggestionIndex,
    handleInputChangeEvent,
    handleInputKeyDown,
    selectSuggestion,
  } = useAiPageSuggestions({
    isOpen,
    inputText,
    setInputText,
    currentPage,
    pageCount,
    outline,
    onTogglePinPage,
  })
  const { canSend, handleSubmit } = useAiMessageComposer({
    inputText,
    isLoading,
    isListening,
    onSendMessage,
  })
  const isStepping = steps.length > 0

  let footerContent: React.ReactNode

  if (isStepping) {
    footerContent = (
      <AIChatStepper
        steps={steps}
        currentStepIndex={currentStepIndex}
        isAutoplayActive={isAutoplayActive}
        autoplayProgress={autoplayProgress}
        onNextStep={onNextStep}
        onPrevStep={onPrevStep}
        onToggleAutoplay={onToggleAutoplay}
        onExitStepper={onExitStepper}
      />
    )
  } else if (isListening) {
    footerContent = (
      <AIChatListeningPanel
        waveContainerRef={waveContainerRef}
        onToggleListening={onToggleListening}
      />
    )
  } else {
    footerContent = (
      <AIChatComposer
        inputText={inputText}
        isLoading={isLoading}
        isListening={isListening}
        isVoiceSupported={isVoiceSupported}
        currentPage={currentPage}
        pinnedPages={pinnedPages}
        showSuggestions={showSuggestions}
        suggestions={suggestions}
        suggestionIndex={suggestionIndex}
        canSend={canSend}
        onSubmit={handleSubmit}
        onInputChange={handleInputChangeEvent}
        onInputKeyDown={handleInputKeyDown}
        onToggleListening={onToggleListening}
        onTogglePinPage={onTogglePinPage}
        onSelectSuggestion={selectSuggestion}
      />
    )
  }

  return (
    <div className="relative z-10 flex h-full w-full flex-col overflow-hidden">
      <div className="flex h-full w-full flex-col">
        <AIChatHeader
          isLoading={isLoading}
          isStepping={isStepping}
          speechEnabled={speechEnabled}
          onSpeechEnabledChange={setSpeechEnabled}
          onClearChat={onClearChat}
          onClose={onClose}
          onMouseDown={onDragStart}
          onTouchStart={onTouchStart}
        />

        <AIChatMessages
          messages={messages}
          isLoading={isLoading}
          scrollRef={scrollRef}
        />

        {speechError && (
          <div className="border-y border-destructive/20 bg-destructive/15 px-3 py-2 text-[10px] leading-normal font-semibold text-destructive select-none">
            {speechError}
          </div>
        )}

        {!isStepping && (
          <>
            <AIVisualTray
              pdfDocument={pdfDocument}
              activeVisualPages={activeVisualPages}
              toggleVisualPage={toggleVisualPage}
              currentPage={currentPage}
              referencedPages={referencedPages}
            />
            <AIChatQuickActions
              isLoading={isLoading}
              hasOutline={hasOutline}
              onQuickAction={onQuickAction}
            />
          </>
        )}

        {footerContent}
      </div>
    </div>
  )
}
