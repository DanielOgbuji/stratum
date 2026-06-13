import { useState, useEffect, useRef, useCallback } from "react"
import { PlusIcon, CheckIcon, PencilIcon, TrashIcon, XIcon, CaretLeftIcon, ChatTextIcon, ClockIcon } from "@phosphor-icons/react"
import { useAiPageSuggestions } from "~/hooks/ai/use-ai-page-suggestions"
import { type Step } from "~/hooks/ai/use-ai-chat-state"
import type {
  ResolvedOutlineItem,
  PDFDocumentProxy,
} from "~/hooks/use-stratum-viewer"
import type { ChatSession } from "~/lib/db"
import { AIChatComposer } from "~/components/viewer/ai/ai-chat-composer"
import { AIChatHeader } from "~/components/viewer/ai/ai-chat-header"
import { AIChatListeningPanel } from "~/components/viewer/ai/ai-chat-listening-panel"
import { AIChatMessages } from "~/components/viewer/ai/ai-chat-messages"
import { AIChatStepper } from "~/components/viewer/ai/ai-chat-stepper"
import { Field, FieldLabel } from "~/components/ui/field"
import { Progress } from "~/components/ui/progress"
import { Button } from "~/components/ui/button"
import { ScrollArea } from "~/components/ui/scroll-area"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "~/components/ui/tabs"
import { getApiKeysStatus, getActiveAiInfo, getCoordinatorCooldown } from "~/lib/ai/gemini-client"
import type {
  AIChatMessage,
  AIQuickAction,
} from "~/components/viewer/ai/ai-chat-types"

interface HistorySessionItemProps {
  session: ChatSession
  isActive: boolean
  onSwitch: () => void
  onDelete: () => void
  onRename: (title: string) => void
}

function HistorySessionItem({
  session,
  isActive,
  onSwitch,
  onDelete,
  onRename,
}: Readonly<HistorySessionItemProps>) {
  const [isEditing, setIsEditing] = useState(false)
  const [title, setTitle] = useState(session.title)

  const handleSave = () => {
    if (title.trim() && title !== session.title) {
      onRename(title.trim())
    }
    setIsEditing(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSave()
    } else if (e.key === "Escape") {
      setTitle(session.title)
      setIsEditing(false)
    }
  }

  return (
    <div
      className={`group flex items-center justify-between border p-2 px-3 text-xs font-mono transition-colors duration-150 rounded-none ${isActive
          ? "border-primary/40 bg-primary/5 text-foreground font-semibold"
          : "border-border bg-card hover:bg-muted text-muted-foreground"
        }`}
    >
      {isEditing ? (
        <input
          type="text"
          title="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          autoFocus
          onFocus={(e) => e.target.select()}
          className={`h-5 w-[80%] bg-transparent border-0 p-0 text-xs font-mono focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 ${isActive ? "text-foreground font-semibold" : "text-muted-foreground"
            }`}
        />
      ) : (
        <button
          type="button"
          onClick={onSwitch}
          className="max-w-[75%] truncate text-left cursor-pointer font-mono"
          title={session.title}
        >
          {session.title}
        </button>
      )}

      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
        {isEditing ? (
          <button
            type="button"
            onClick={handleSave}
            className="text-primary hover:text-primary/80 cursor-pointer"
            title="Save Name"
          >
            <CheckIcon className="size-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="text-muted-foreground hover:text-foreground cursor-pointer"
            title="Rename Session"
          >
            <PencilIcon className="size-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
          className="text-muted-foreground hover:text-destructive cursor-pointer"
          title="Delete Session"
        >
          <TrashIcon className="size-3.5" />
        </button>
      </div>
    </div>
  )
}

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
  onSendMessage: (text: string) => void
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
  onDragStart?: (e: React.MouseEvent | React.TouchEvent) => void
  onTouchStart?: (e: React.TouchEvent) => void
  pdfDocument: PDFDocumentProxy | null
  activeVisualPages: number[]
  toggleVisualPage: (pageNum: number) => void
  referencedPages: number[]
  onRemoveReferencedPage: (pageNum: number) => void
  isEmbeddingIndexing: boolean
  embeddingIndexedCount: number
  embeddingTotalCount: number
  // Sessions props
  sessions: ChatSession[]
  currentSessionId: string | null
  onNewSession: () => void
  onSwitchSession: (sessionId: string) => void
  onDeleteSession: (sessionId: string) => void
  onRenameSession: (sessionId: string, title: string) => void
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
  speechEnabled,
  setSpeechEnabled,
  isVoiceSupported,
  speechError,
  onToggleListening,
  onCancelListening,
  onStopListening,
  onSendMessage,
  onSpeak,
  isSpeakingLoading,
  isSpeaking,
  speakingText,
  speakingCharIndex,
  onPageSelect,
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
  onStartStepper,
  onDragStart,
  onTouchStart,
  pdfDocument,
  activeVisualPages,
  toggleVisualPage,
  referencedPages,
  onRemoveReferencedPage,
  isEmbeddingIndexing,
  embeddingIndexedCount,
  embeddingTotalCount,
  sessions,
  currentSessionId,
  onNewSession,
  onSwitchSession,
  onDeleteSession,
  onRenameSession,
}: Readonly<AIChatPanelProps>) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isLoading, isListening])

  const waveContainerRef = useRef<HTMLDivElement | null>(null)
  const animationRef = useRef<number | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const isActive = isOpen && isListening && !isTranscribing

  const stopAnalysis = useCallback(() => {
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close().catch((e) => console.error("Error closing AudioContext:", e))
      audioContextRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (waveContainerRef.current) {
      const bars = waveContainerRef.current.children
      for (let i = 0; i < bars.length; i++) {
        const bar = bars[i] as HTMLSpanElement
        if (bar) bar.style.transform = "scaleY(0.25)"
      }
    }
  }, [])

  useEffect(() => {
    if (!isActive) { stopAnalysis(); return }
    let active = true
    async function startAnalysis() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        if (!active) { stream.getTracks().forEach((track) => track.stop()); return }
        streamRef.current = stream
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
        const audioContext = new AudioContextClass()
        audioContextRef.current = audioContext
        const source = audioContext.createMediaStreamSource(stream)
        const analyser = audioContext.createAnalyser()
        analyser.fftSize = 32
        source.connect(analyser)
        const bufferLength = analyser.frequencyBinCount
        const dataArray = new Uint8Array(bufferLength)
        const draw = () => {
          if (!active) return
          animationRef.current = requestAnimationFrame(draw)
          analyser.getByteFrequencyData(dataArray)
          if (waveContainerRef.current) {
            const bars = waveContainerRef.current.children
            const barCount = bars.length
            const centerIdx = (barCount - 1) / 2
            for (let i = 0; i < barCount; i++) {
              const distanceFromCenter = Math.abs(i - centerIdx)
              const dataIndex = Math.min(
                Math.floor((distanceFromCenter / centerIdx) * (bufferLength / 1.5)),
                bufferLength - 1
              )
              const rawVal = dataArray[dataIndex] || 0
              let scale = 0.15 + (rawVal / 255) * 0.85
              const bar = bars[i] as HTMLSpanElement
              if (bar) bar.style.transform = `scaleY(${scale})`
            }
          }
        }
        draw()
      } catch (error) {
        console.warn("Audio analyser failed to start:", error)
        if (waveContainerRef.current) {
          const bars = waveContainerRef.current.children
          for (let i = 0; i < bars.length; i++) {
            const bar = bars[i] as HTMLSpanElement
            if (bar) {
              bar.style.animation = `soundwave 0.8s ease-in-out infinite`
              bar.style.animationDelay = `${i * 0.15}s`
            }
          }
        }
      }
    }
    startAnalysis()
    return () => { active = false; stopAnalysis() }
  }, [isActive, stopAnalysis])
  const [isOnline, setIsOnline] = useState(() => typeof window !== "undefined" ? navigator.onLine : true)
  useEffect(() => {
    const goOnline = () => setIsOnline(true)
    const goOffline = () => setIsOnline(false)
    window.addEventListener("online", goOnline)
    window.addEventListener("offline", goOffline)
    return () => {
      window.removeEventListener("online", goOnline)
      window.removeEventListener("offline", goOffline)
    }
  }, [])
  const [activeTab, setActiveTab] = useState<"chat" | "history">("chat")
  const [showInfo, setShowInfo] = useState(false)
  const [apiKeysStatus, setApiKeysStatus] = useState(() => getApiKeysStatus())
  const [cooldownSecs, setCooldownSecs] = useState<number | null>(null)

  useEffect(() => {
    if (!showInfo) return

    const timer = setInterval(() => {
      setApiKeysStatus(getApiKeysStatus())
    }, 1000)

    return () => clearInterval(timer)
  }, [showInfo])

  useEffect(() => {
    if (!isLoading) {
      setCooldownSecs(null)
      return
    }
    const timer = setInterval(() => {
      const cd = getCoordinatorCooldown("chat")
      setCooldownSecs(cd?.secondsLeft ?? null)
    }, 500)
    return () => clearInterval(timer)
  }, [isLoading])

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
  const trimmedInput = inputText.trim()
  const canSend = Boolean(trimmedInput) && !isLoading && !isListening && isOnline
  const handleSubmit = useCallback(
    (event: React.SubmitEvent<HTMLFormElement>) => {
      event.preventDefault()
      if (trimmedInput) onSendMessage(inputText)
    },
    [inputText, onSendMessage, trimmedInput]
  )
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
        isSpeakingLoading={isSpeakingLoading}
        speakingText={speakingText}
        speakingCharIndex={speakingCharIndex}
      />
    )
  } else if (isListening || isTranscribing) {
    footerContent = (
      <AIChatListeningPanel
        waveContainerRef={waveContainerRef}
        onCancel={onCancelListening}
        onStop={onStopListening}
        isTranscribing={isTranscribing}
      />
    )
  } else {
    footerContent = (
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
      />
    )
  }

  const activeAiInfo = getActiveAiInfo()

  return (
    <div className="relative z-10 flex h-full w-full flex-col overflow-hidden">
      <div className="flex h-full w-full flex-col">
        <AIChatHeader
          isLoading={isLoading}
          isStepping={isStepping}
          onClearChat={onClearChat}
          onClose={onClose}
          onNewSession={onNewSession}
          onMouseDown={onDragStart}
          onTouchStart={onTouchStart}
          onToggleInfo={() => setShowInfo((prev) => !prev)}
        />

        <Tabs
          value={activeTab}
          onValueChange={(val) => setActiveTab(val as "chat" | "history")}
          className="flex flex-col flex-1 min-h-0 gap-0"
        >
          {/* Navigation Tabs List using Shadcn TabsList */}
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

          {/* Ask AI Tab Content */}
          <TabsContent value="chat" className="flex-1 flex flex-col min-h-0 outline-none">
            {isEmbeddingIndexing && (
              <Field className="w-full border-b border-border bg-muted/20 p-3 select-none">
                <FieldLabel htmlFor="embedding-progress" className="flex w-full items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <span>Indexing PDF Pages</span>
                  <span>
                    {embeddingIndexedCount} / {embeddingTotalCount} ({Math.round((embeddingIndexedCount / (embeddingTotalCount || 1)) * 100)}%)
                  </span>
                </FieldLabel>
                <Progress
                  value={(embeddingIndexedCount / (embeddingTotalCount || 1)) * 100}
                  id="embedding-progress"
                  className="mt-1 h-1 bg-muted/60"
                />
              </Field>
            )}

            <AIChatMessages
              messages={messages}
              isLoading={isLoading}
              scrollRef={scrollRef}
              onPageSelect={onPageSelect}
              onStartStepper={onStartStepper}
              onSpeak={onSpeak}
              isSpeakingLoading={isSpeakingLoading}
              isSpeaking={isSpeaking}
              speakingText={speakingText}
              speakingCharIndex={speakingCharIndex}
            />

            {speechError && (
              <div className="border-y border-destructive/20 bg-destructive/15 px-3 py-2 text-[10px] leading-normal font-semibold text-destructive select-none">
                {speechError}
              </div>
            )}

            {!isOnline && (
              <div className="border-y border-muted-foreground/20 bg-muted/30 px-3 py-2 text-[10px] leading-normal font-semibold text-muted-foreground select-none text-center">
                No internet connection. AI requires a network connection to respond.
              </div>
            )}
            {cooldownSecs !== null && cooldownSecs > 0 && (
              <div className="border-y border-amber-500/20 bg-amber-500/10 px-3 py-2 text-[10px] leading-normal font-semibold text-amber-600 select-none text-center">
                All API keys rate-limited. Retrying automatically in {cooldownSecs}s...
              </div>
            )}

            {footerContent}
          </TabsContent>

          {/* Chat Sessions History Tab Content */}
          <TabsContent value="history" className="flex-1 flex flex-col min-h-0 bg-card outline-none">
            <div className="min-h-0 flex-1 flex flex-col">
              <ScrollArea className="h-full">
                <div className="p-4 flex flex-col gap-4 select-none">
                  <div className="flex items-center justify-between border-b border-border/40 pb-4 box-border">
                    <span className="text-[10px] pl-2 font-bold uppercase tracking-wider text-muted-foreground">
                      Chat Sessions
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-6 px-2.5 rounded-none text-[9px] font-bold flex items-center gap-1 border-primary/20 text-sidebar-primary hover:bg-primary/5 cursor-pointer"
                      onClick={() => {
                        onNewSession()
                        setActiveTab("chat")
                      }}
                    >
                      <PlusIcon className="size-3" />
                      <span className="mt-px">New Chat</span>
                    </Button>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {sessions.map((sess) => (
                      <HistorySessionItem
                        key={sess.id}
                        session={sess}
                        isActive={sess.id === currentSessionId}
                        onSwitch={() => {
                          onSwitchSession(sess.id)
                          setActiveTab("chat")
                        }}
                        onDelete={() => onDeleteSession(sess.id)}
                        onRename={(title) => onRenameSession(sess.id, title)}
                      />
                    ))}
                  </div>
                </div>
              </ScrollArea>
            </div>
          </TabsContent>

        </Tabs>

        {/* Info Panel Overlay */}
        {showInfo && (
          <div className="absolute inset-0 z-20 flex flex-col bg-card min-h-0 overflow-hidden">
            <div className="flex items-center gap-2 border-b border-border px-2 py-2">
              <Button
                variant="ghost"
                size="icon-sm"
                className="rounded-none text-muted-foreground hover:text-foreground shrink-0"
                onClick={() => setShowInfo(false)}
              >
                <CaretLeftIcon className="size-4" />
              </Button>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                API Info
              </span>
            </div>
            <div className="min-h-0 flex-1 flex flex-col">
              <ScrollArea className="h-full">
              <div className="p-4 flex flex-col gap-5 select-none">

                {/* PDF Indexing status */}
                <Field className="w-full">
                  <FieldLabel className="flex w-full items-center justify-between text-xs text-muted-foreground">
                    <span>Document Indexing Progress</span>
                    <span>
                      <span className="text-sidebar-primary">{embeddingIndexedCount}</span> <span className="text-foreground">/ {embeddingTotalCount}</span> ({Math.round((embeddingIndexedCount / (embeddingTotalCount || 1)) * 100)}%)
                    </span>
                  </FieldLabel>
                  <Progress
                    value={(embeddingIndexedCount / (embeddingTotalCount || 1)) * 100}
                    className="h-1.5 bg-muted rounded-none"
                  />
                </Field>

                {/* Active AI Model */}
                <div className="border border-border bg-card p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                    Model
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="font-mono text-xs text-foreground font-medium capitalize italic">
                      {activeAiInfo.model}
                    </div>
                    <div className="font-mono text-[10px] text-sidebar-primary">
                      {activeAiInfo.keyName}
                    </div>
                  </div>
                </div>

                {/* API Keys Burn Rate */}
                <div className="flex flex-col gap-2">
                  <div className="text-[10px] text-center font-bold uppercase tracking-wider text-muted-foreground">
                    Burn Rates
                  </div>
                  <div className="flex flex-col gap-3">
                    {apiKeysStatus.map((status) => {
                      const embedRpmPct = Math.min(100, (status.embedding.rpmUsed / 100) * 100)
                      const embedTpmPct = Math.min(100, (status.embedding.tpmUsed / 30000) * 100)
                      const genRpmPct = Math.min(100, (status.generation.rpmUsed / 15) * 100)
                      const genTpmPct = Math.min(100, (status.generation.tpmUsed / 250000) * 100)

                      return (
                        <div key={status.keyIndex} className="border border-border bg-card p-3 pb-2 font-mono text-[10px] text-muted-foreground flex flex-col gap-2">
                          <div className="font-bold text-foreground border-b border-border/40 pb-3 pl-1 flex justify-between">
                            <span className="text-xs mt-px">{status.keyName}</span>
                            {status.keyName === activeAiInfo.keyName && (
                              <span className="text-[8px] bg-sidebar-primary/10 text-sidebar-primary px-1.5 py-0.5 uppercase tracking-wider font-semibold font-sans">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-x-4 gap-y-2 px-2">
                            <div className="flex flex-col">
                              <span className="text-[9px] uppercase tracking-wide text-muted-foreground/80">Embedding RPM</span>
                              <span className="text-foreground font-semibold text-sm"><span className="text-muted-foreground">{status.embedding.rpmUsed}</span> / 100 ({Math.round(embedRpmPct)}%)</span>
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[9px] uppercase tracking-wide text-muted-foreground/80">Embedding TPM</span>
                              <span className="text-foreground font-semibold text-sm"><span className="text-muted-foreground">{status.embedding.tpmUsed}</span> / 30K ({Math.round(embedTpmPct)}%)</span>
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[9px] uppercase tracking-wide text-muted-foreground/80">Generation RPM</span>
                              <span className="text-foreground font-semibold text-sm"><span className="text-muted-foreground">{status.generation.rpmUsed}</span> / 15 ({Math.round(genRpmPct)}%)</span>
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[9px] uppercase tracking-wide text-muted-foreground/80">Generation TPM</span>
                              <span className="text-foreground font-semibold text-sm"><span className="text-muted-foreground">{status.generation.tpmUsed}</span> / 250K ({Math.round(genTpmPct)}%)</span>
                            </div>
                          </div>
                          <div className="text-[9px] text-muted-foreground/80 border-t border-border/40 pt-2 mt-1 flex justify-between">
                            <span>Embed RPD: {status.embedding.rpdUsed} / 1K</span>
                            <span>Gen RPD: {status.generation.rpdUsed} / 500</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </ScrollArea>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
export default AIChatPanel
