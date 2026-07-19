import { useState, useCallback } from "react"
import { ChatTextIcon, ClockIcon } from "@phosphor-icons/react"
import { useAiPageSuggestions } from "~/hooks/ai/use-ai-page-suggestions"
import { type Step } from "~/hooks/ai/use-ai-chat-state"
import type {
  ResolvedOutlineItem,
  PDFDocumentProxy,
} from "~/hooks/use-stratum-viewer"
import type { ChatSession } from "~/lib/db"
import { AIChatComposer } from "~/components/viewer/ai/ai-chat-composer"
import { AIChatHeader } from "~/components/viewer/ai/ai-chat-header"
import { AIChatHistory } from "~/components/viewer/ai/ai-chat-history"
import { AIChatListeningPanel } from "~/components/viewer/ai/ai-chat-listening-panel"
import { AIChatMessages } from "~/components/viewer/ai/ai-chat-messages"
import { AIChatStepper } from "~/components/viewer/ai/ai-chat-stepper"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "~/components/ui/tabs"
import { useAudioWaveformAnalyser } from "~/components/viewer/ai/use-audio-waveform-analyser"
import { useOnlineStatus } from "~/components/viewer/ai/use-online-status"
import { useApiCooldownTimer } from "~/components/viewer/ai/use-api-cooldown-timer"
import { StatusBarBanners } from "~/components/viewer/ai/status-bar-banners"
import { AIChatInfoPanel } from "~/components/viewer/ai/ai-chat-info-panel"
import { IndexingProgressBar } from "~/components/viewer/ai/indexing-progress-bar"

import type {
  AIChatMessage,
  AIQuickAction,
  ReplyLevel,
} from "~/components/viewer/ai/ai-chat-types"


interface AIChatPanelProps {
  isOpen: boolean
  onClose: () => void
  messages: AIChatMessage[]
  inputText: string
  setInputText: (text: string) => void
  isLoading: boolean
  isListening: boolean
  isTranscribing: boolean
  speechEnabled: boolean
  setSpeechEnabled: (enabled: boolean) => void
  isVoiceSupported: boolean
  speechError: string | null
  onToggleListening: () => void
  onCancelListening: () => void
  onStopListening: () => void
  onSendMessage: (text: string, rawInputText?: string, rawContextSnippets?: { page: number; text: string }[]) => void
  onAbort: () => void
  onSpeak?: (text: string, steps?: Step[]) => void
  isSpeakingLoading?: boolean
  isSpeaking?: boolean
  speakingText?: string | null
  speakingCharIndex?: number | null
  onPageSelect: (page: number) => void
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
  onStartStepper?: (steps: Step[]) => void
  onRevertMessage?: (index: number) => void
  onDragStart?: (e: React.MouseEvent | React.TouchEvent) => void
  onTouchStart?: (e: React.TouchEvent) => void
  pdfDocument: PDFDocumentProxy | null
  activeVisualPages: number[]
  toggleVisualPage: (pageNum: number) => void
  referencedPages: number[]
  onRemoveReferencedPage: (pageNum: number) => void
  // Sessions props
  sessions: ChatSession[]
  currentSessionId: string | null
  onNewSession: () => void
  onSwitchSession: (sessionId: string) => void
  onDeleteSession: (sessionId: string) => void
  onRenameSession: (sessionId: string, title: string) => void
  replyLevel: ReplyLevel
  onReplyLevelChange: (level: ReplyLevel) => void
  indexingProgress: number
  indexingComplete: boolean
  contextSnippets: { page: number; text: string }[]
  onRemoveContextSnippet: (index: number) => void
  onRestoreContextSnippets?: (snippets: { page: number; text: string }[]) => void
}

interface AIChatFooterContentProps {
  isStepping: boolean
  steps: Step[]
  currentStepIndex: number
  isAutoplayActive: boolean
  autoplayProgress: number
  onNextStep: () => void
  onPrevStep: () => void
  onToggleAutoplay: () => void
  onExitStepper: () => void
  isSpeakingLoading?: boolean
  speakingText?: string | null
  speakingCharIndex?: number | null
  isListening: boolean
  isTranscribing: boolean
  waveContainerRef: React.RefObject<HTMLDivElement | null>
  onCancelListening: () => void
  onStopListening: () => void
  onSendMessage: (text: string, rawInputText?: string, rawContextSnippets?: { page: number; text: string }[]) => void
  inputText: string
  setInputText: (text: string) => void
  isLoading: boolean
  isVoiceSupported: boolean
  isOnline: boolean
  currentPage: number
  pageCount: number
  pinnedPages: number[]
  outline: ResolvedOutlineItem[] | null
  onAbort: () => void
  onToggleListening: () => void
  onTogglePinPage: (page: number) => void
  pdfDocument: PDFDocumentProxy | null
  activeVisualPages: number[]
  toggleVisualPage: (pageNum: number) => void
  referencedPages: number[]
  onRemoveReferencedPage: (pageNum: number) => void
  isOpen: boolean
  replyLevel: ReplyLevel
  onReplyLevelChange: (level: ReplyLevel) => void
  contextSnippets: { page: number; text: string }[]
  onRemoveContextSnippet: (index: number) => void
}

function AIChatFooterContent(props: Readonly<AIChatFooterContentProps>) {
  const {
    isStepping, steps, currentStepIndex, isAutoplayActive, autoplayProgress,
    onNextStep, onPrevStep, onToggleAutoplay, onExitStepper,
    isSpeakingLoading, speakingText, speakingCharIndex,
    isListening, isTranscribing, waveContainerRef,
    onCancelListening, onStopListening, onSendMessage,
    inputText, setInputText, isLoading, isVoiceSupported, isOnline,
    currentPage, pageCount, pinnedPages, outline,
    onAbort, onToggleListening, onTogglePinPage,
    pdfDocument, activeVisualPages, toggleVisualPage,
    referencedPages, onRemoveReferencedPage, isOpen,
    replyLevel, onReplyLevelChange,
    contextSnippets, onRemoveContextSnippet,
  } = props
  const trimmedInput = inputText.trim()
  const canSend = Boolean(trimmedInput || contextSnippets.length > 0) && !isLoading && !isListening && isOnline

  const handleSubmit = useCallback(
    (event: React.SubmitEvent<HTMLFormElement>) => {
      event.preventDefault()
      const snippets = contextSnippets
      let text = inputText
      if (snippets.length > 0) {
        const blocks = snippets.map((s) => `> ${s.text.replaceAll('\n', "\n> ")}`)
        text = blocks.join("\n\n") + "\n\n" + text
      }
      text = text.replaceAll('\uFFFC', "")
      if (text.trim()) onSendMessage(text, inputText, snippets.length > 0 ? snippets : undefined)
      for (let i = snippets.length; i > 0; i--) onRemoveContextSnippet(0)
    },
    [inputText, onSendMessage, contextSnippets, onRemoveContextSnippet]
  )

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

  if (isStepping) {
    return (
      <AIChatStepper
        steps={steps}
        currentStepIndex={currentStepIndex}
        isAutoplayActive={isAutoplayActive}
        autoplayProgress={autoplayProgress}
        onNextStep={onNextStep}
        onPrevStep={onPrevStep}
        onToggleAutoplay={onToggleAutoplay}
        onExitStepper={onExitStepper}
        isSpeakingLoading={isSpeakingLoading}
        speakingText={speakingText}
        speakingCharIndex={speakingCharIndex}
      />
    )
  }

  if (isListening || isTranscribing) {
    return (
      <AIChatListeningPanel
        waveContainerRef={waveContainerRef}
        onCancel={onCancelListening}
        onStop={onStopListening}
        isTranscribing={isTranscribing}
      />
    )
  }

  return (
    <AIChatComposer
      inputText={inputText}
      isLoading={isLoading}
      isListening={isListening}
      isVoiceSupported={isVoiceSupported}
      disabled={!isOnline}
      currentPage={currentPage}
      pinnedPages={pinnedPages}
      showSuggestions={showSuggestions}
      suggestions={suggestions}
      suggestionIndex={suggestionIndex}
      canSend={canSend}
      onAbort={onAbort}
      onSubmit={handleSubmit}
      onInputChange={handleInputChangeEvent}
      onInputKeyDown={handleInputKeyDown}
      onToggleListening={onToggleListening}
      onTogglePinPage={onTogglePinPage}
      onSelectSuggestion={selectSuggestion}
      pdfDocument={pdfDocument}
      activeVisualPages={activeVisualPages}
      toggleVisualPage={toggleVisualPage}
      referencedPages={referencedPages}
      onRemoveReferencedPage={onRemoveReferencedPage}
      replyLevel={replyLevel}
      onReplyLevelChange={onReplyLevelChange}
              contextSnippets={contextSnippets}
              onRemoveContextSnippet={onRemoveContextSnippet}
            />
  )
}

interface AIChatTabsContentProps {
  activeTab: "chat" | "history"
  setActiveTab: (tab: "chat" | "history") => void
  messages: AIChatMessage[]
  isLoading: boolean
  onPageSelect: (page: number) => void
  onStartStepper?: (steps: Step[]) => void
  onSpeak?: (text: string, steps?: Step[]) => void
  isSpeakingLoading?: boolean
  isSpeaking?: boolean
  speakingText?: string | null
  speakingCharIndex?: number | null
  onRevertMessage?: (index: number) => void
  speechError: string | null
  isOnline: boolean
  cooldownSecs: number | null
  footerContent: React.ReactNode
  sessions: ChatSession[]
  currentSessionId: string | null
  onNewSession: () => void
  onSwitchSession: (sessionId: string) => void
  onDeleteSession: (sessionId: string) => void
  onRenameSession: (sessionId: string, title: string) => void
  indexingProgress: number
  indexingComplete: boolean
}

function AIChatTabsContent(props: Readonly<AIChatTabsContentProps>) {
  const {
    activeTab, setActiveTab,
    messages, isLoading, onPageSelect, onStartStepper, onSpeak,
    isSpeakingLoading, isSpeaking, speakingText, speakingCharIndex,
    onRevertMessage, speechError, isOnline, cooldownSecs,
    footerContent,
    sessions, currentSessionId, onNewSession, onSwitchSession, onDeleteSession, onRenameSession,
    indexingProgress, indexingComplete,
  } = props
  return (
    <Tabs
      value={activeTab}
      onValueChange={(val) => setActiveTab(val as "chat" | "history")}
      className="flex flex-col flex-1 min-h-0 gap-0"
    >
      <TabsList className="w-full justify-between rounded-none p-1 shrink-0">
        <TabsTrigger
          value="chat"
          className="flex-1 text-[10px] font-bold h-full rounded-none cursor-pointer hover:bg-muted/60"
        >
          <ChatTextIcon className="size-3" weight="bold" />
          Chat
        </TabsTrigger>
        <TabsTrigger
          value="history"
          className="flex-1 text-[10px] font-bold h-full rounded-none cursor-pointer hover:bg-muted/60"
        >
          <ClockIcon className="size-3" weight="bold" />
          History
        </TabsTrigger>
      </TabsList>

      <TabsContent value="chat" className="flex-1 flex flex-col min-h-0 outline-none">
        <AIChatMessages
          messages={messages}
          isLoading={isLoading}
          onPageSelect={onPageSelect}
          onStartStepper={onStartStepper}
          onSpeak={onSpeak}
          isSpeakingLoading={isSpeakingLoading}
          isSpeaking={isSpeaking}
          speakingText={speakingText}
          speakingCharIndex={speakingCharIndex}
          onRevertMessage={onRevertMessage}
        />

        <StatusBarBanners
          speechError={speechError}
          isOnline={isOnline}
          cooldownSecs={cooldownSecs}
        />

        <IndexingProgressBar progress={indexingProgress} isComplete={indexingComplete} />
        {footerContent}
      </TabsContent>

      <TabsContent value="history" className="flex-1 flex flex-col min-h-0 bg-card outline-none">
        <AIChatHistory
          sessions={sessions}
          currentSessionId={currentSessionId}
          onNewSession={onNewSession}
          onSwitchSession={onSwitchSession}
          onDeleteSession={onDeleteSession}
          onRenameSession={onRenameSession}
          onSwitchToChat={() => setActiveTab("chat")}
        />
      </TabsContent>
    </Tabs>
  )
}

function usePanelLocalState(isOpen: boolean, isListening: boolean, isTranscribing: boolean, isLoading: boolean) {
  const { waveContainerRef } = useAudioWaveformAnalyser(isOpen && isListening && !isTranscribing)
  const isOnline = useOnlineStatus()
  const cooldownSecs = useApiCooldownTimer(isLoading)
  const [activeTab, setActiveTab] = useState<"chat" | "history">("chat")
  const [showInfo, setShowInfo] = useState(false)
  return { waveContainerRef, isOnline, cooldownSecs, activeTab, setActiveTab, showInfo, setShowInfo }
}

export function AIChatPanel({
  isOpen,
  onClose,
  messages,
  inputText,
  setInputText,
  isLoading,
  isListening,
  isTranscribing,
  speechEnabled: _speechEnabled,
  setSpeechEnabled: _setSpeechEnabled,
  isVoiceSupported,
  speechError,
  onToggleListening,
  onCancelListening,
  onStopListening,
  onSendMessage,
  onAbort,
  onSpeak,
  isSpeakingLoading,
  isSpeaking,
  speakingText,
  speakingCharIndex,
  onPageSelect,
  onClearChat,
  onQuickAction: _onQuickAction,
  hasOutline: _hasOutline,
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
  onStartStepper,
  onRevertMessage,
  onDragStart,
  onTouchStart,
  pdfDocument,
  activeVisualPages,
  toggleVisualPage,
  referencedPages,
  onRemoveReferencedPage,
  sessions,
  currentSessionId,
  onNewSession,
  onSwitchSession,
  onDeleteSession,
  onRenameSession,
  replyLevel,
  onReplyLevelChange,
  indexingProgress,
  indexingComplete,
  contextSnippets,
  onRemoveContextSnippet,
  onRestoreContextSnippets,
}: Readonly<AIChatPanelProps>) {
  const { waveContainerRef, isOnline, cooldownSecs, activeTab, setActiveTab, showInfo, setShowInfo } = usePanelLocalState(isOpen, isListening, isTranscribing, isLoading)
  const handleRevert = (idx: number) => { const m = messages[idx]; if (m?.contextSnippets?.length) { onRestoreContextSnippets?.(m.contextSnippets) } onRevertMessage?.(idx) }
  return (
    <div className="relative z-10 flex h-full w-full flex-col overflow-hidden">
      <AIChatHeader
          isLoading={isLoading}
          isStepping={steps.length > 0}
          onClearChat={onClearChat}
          onClose={onClose}
          onNewSession={onNewSession}
          onMouseDown={onDragStart}
          onTouchStart={onTouchStart}
          onToggleInfo={() => setShowInfo((prev) => !prev)}
        />
        <AIChatTabsContent
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          messages={messages}
          isLoading={isLoading}
          onPageSelect={onPageSelect}
          onStartStepper={onStartStepper}
          onSpeak={onSpeak}
          isSpeakingLoading={isSpeakingLoading}
          isSpeaking={isSpeaking}
          speakingText={speakingText}
          speakingCharIndex={speakingCharIndex}
          onRevertMessage={handleRevert}
          speechError={speechError ?? null}
          isOnline={isOnline}
          cooldownSecs={cooldownSecs}
          footerContent={
            <AIChatFooterContent
              isStepping={steps.length > 0}
              steps={steps}
              currentStepIndex={currentStepIndex}
              isAutoplayActive={isAutoplayActive}
              autoplayProgress={autoplayProgress}
              onNextStep={onNextStep}
              onPrevStep={onPrevStep}
              onToggleAutoplay={onToggleAutoplay}
              onExitStepper={onExitStepper}
              isSpeakingLoading={isSpeakingLoading}
              speakingText={speakingText}
              speakingCharIndex={speakingCharIndex}
              isListening={isListening}
              isTranscribing={isTranscribing}
              waveContainerRef={waveContainerRef}
              onCancelListening={onCancelListening}
              onStopListening={onStopListening}
              onSendMessage={onSendMessage}
              inputText={inputText}
              setInputText={setInputText}
              isLoading={isLoading}
              isVoiceSupported={isVoiceSupported}
              isOnline={isOnline}
              currentPage={currentPage}
              pageCount={pageCount}
              pinnedPages={pinnedPages}
              outline={outline}
              onAbort={onAbort}
              onToggleListening={onToggleListening}
              onTogglePinPage={onTogglePinPage}
              pdfDocument={pdfDocument}
              activeVisualPages={activeVisualPages}
              toggleVisualPage={toggleVisualPage}
              referencedPages={referencedPages}
              onRemoveReferencedPage={onRemoveReferencedPage}
              isOpen={isOpen}
              replyLevel={replyLevel}
              onReplyLevelChange={onReplyLevelChange}
              contextSnippets={contextSnippets}
              onRemoveContextSnippet={onRemoveContextSnippet}
            />
          }
          sessions={sessions}
          currentSessionId={currentSessionId}
          onNewSession={onNewSession}
          onSwitchSession={onSwitchSession}
          onDeleteSession={onDeleteSession}
          onRenameSession={onRenameSession}
          indexingProgress={indexingProgress}
          indexingComplete={indexingComplete}
        />
        {showInfo && <AIChatInfoPanel onClose={() => setShowInfo(false)} />}
    </div>
  )
}
export default AIChatPanel
