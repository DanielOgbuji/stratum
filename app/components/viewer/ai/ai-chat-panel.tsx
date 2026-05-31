import * as React from "react"
import {
  Microphone as MicrophoneIcon,
  MicrophoneSlash as MicrophoneSlashIcon,
  PaperPlaneRight as PaperPlaneRightIcon,
  X as XIcon,
  SpeakerHigh as SpeakerHighIcon,
  SpeakerSlash as SpeakerSlashIcon,
  CircleNotch,
  Trash as TrashIcon,
  CaretLeft,
  CaretRight,
  Play,
  Pause
} from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import { ScrollArea } from "~/components/ui/scroll-area"
import { Input } from "~/components/ui/input"
import { useAudioAnalyser } from "~/hooks/ai/use-audio-analyser"
import { type Step } from "~/hooks/ai/use-ai-chat-state"
import type { ResolvedOutlineItem } from "~/hooks/use-stratum-viewer"
import { cn } from "~/lib/utils"

interface FlatOutlineItem {
  title: string
  pageNumber: number
}

function flattenOutline(items: ResolvedOutlineItem[] | null): FlatOutlineItem[] {
  if (!items) return []
  const result: FlatOutlineItem[] = []
  function traverse(arr: ResolvedOutlineItem[]) {
    for (const item of arr) {
      if (item.pageNumber !== null && item.pageNumber !== undefined) {
        result.push({ title: item.title, pageNumber: item.pageNumber })
      }
      if (item.items && item.items.length > 0) {
        traverse(item.items)
      }
    }
  }
  traverse(items)
  return result
}

interface HighlightResult {
  snippet: string
  pageNumber: number
  matched: boolean
}

interface Message {
  role: "user" | "model"
  content: string
  timestamp: Date
  highlight?: HighlightResult | null
  steps?: Step[]
}

interface AIChatPanelProps {
  isOpen: boolean
  onClose: () => void
  isToolbarHidden: boolean
  messages: Message[]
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
  onQuickAction: (type: "page" | "outline") => void
  hasOutline: boolean
  currentPage: number
  // Pinning props
  pinnedPages: number[]
  onTogglePinPage: (page: number) => void
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  // Stepper props
  steps: Step[]
  currentStepIndex: number
  isAutoplayActive: boolean
  autoplayProgress: number
  onNextStep: () => void
  onPrevStep: () => void
  onToggleAutoplay: () => void
  onExitStepper: () => void
}

export function AIChatPanel({
  isOpen,
  onClose,
  isToolbarHidden,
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
  // Pinning props
  pinnedPages,
  onTogglePinPage,
  pageCount,
  outline,
  // Stepper props
  steps,
  currentStepIndex,
  isAutoplayActive,
  autoplayProgress,
  onNextStep,
  onPrevStep,
  onToggleAutoplay,
  onExitStepper,
}: AIChatPanelProps) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null)
  const waveContainerRef = useAudioAnalyser(isOpen && isListening)

  // Autocomplete states & helpers
  const [showSuggestions, setShowSuggestions] = React.useState(false)
  const [suggestionQuery, setSuggestionQuery] = React.useState("")
  const [suggestionIndex, setSuggestionIndex] = React.useState(0)

  const flatOutline = React.useMemo(() => flattenOutline(outline), [outline])

  const filteredSuggestions = React.useMemo(() => {
    if (!showSuggestions) return []

    const options: Array<{ label: string; page: number; subtitle?: string }> = []

    // Add current page if matches or query empty
    const currentLabel = "Current Page"
    const currentSubtitle = `Page ${currentPage}`
    if (
      !suggestionQuery ||
      currentLabel.toLowerCase().includes(suggestionQuery.toLowerCase()) ||
      currentSubtitle.toLowerCase().includes(suggestionQuery.toLowerCase())
    ) {
      options.push({ label: currentLabel, page: currentPage, subtitle: currentSubtitle })
    }

    // Filter outline items
    const queryLower = suggestionQuery.toLowerCase()
    flatOutline.forEach((item) => {
      const matchesTitle = item.title.toLowerCase().includes(queryLower)
      const matchesPage = String(item.pageNumber).includes(queryLower)
      if (matchesTitle || matchesPage) {
        options.push({
          label: item.title,
          page: item.pageNumber,
          subtitle: `Page ${item.pageNumber}`,
        })
      }
    })

    // If query is a valid page number, add it
    const parsedPage = parseInt(suggestionQuery, 10)
    if (!isNaN(parsedPage) && parsedPage >= 1 && parsedPage <= pageCount) {
      if (!options.some((o) => o.page === parsedPage)) {
        options.push({
          label: `Go to Page ${parsedPage}`,
          page: parsedPage,
          subtitle: `Direct`
        })
      }
    }

    return options.slice(0, 6)
  }, [showSuggestions, suggestionQuery, flatOutline, currentPage, pageCount])

  const selectSuggestion = (page: number) => {
    onTogglePinPage(page)

    // Strip "@..." from input text
    const lastAtIndex = inputText.lastIndexOf("@")
    if (lastAtIndex !== -1) {
      const newVal = inputText.substring(0, lastAtIndex)
      setInputText(newVal)
    }

    setShowSuggestions(false)
    setSuggestionQuery("")
  }

  const handleInputChange = (val: string) => {
    setInputText(val)

    const lastAtIndex = val.lastIndexOf("@")
    if (lastAtIndex !== -1) {
      const textAfterAt = val.substring(lastAtIndex + 1)
      if (/\s/.test(textAfterAt)) {
        setShowSuggestions(false)
        setSuggestionQuery("")
      } else {
        setShowSuggestions(true)
        setSuggestionQuery(textAfterAt)
        setSuggestionIndex(0)
      }
    } else {
      setShowSuggestions(false)
      setSuggestionQuery("")
    }
  }

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || filteredSuggestions.length === 0) return

    if (e.key === "ArrowDown") {
      e.preventDefault()
      setSuggestionIndex((prev) => (prev + 1) % filteredSuggestions.length)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setSuggestionIndex((prev) => (prev - 1 + filteredSuggestions.length) % filteredSuggestions.length)
    } else if (e.key === "Enter") {
      e.preventDefault()
      const selected = filteredSuggestions[suggestionIndex]
      if (selected) {
        selectSuggestion(selected.page)
      }
    } else if (e.key === "Escape") {
      e.preventDefault()
      setShowSuggestions(false)
      setSuggestionQuery("")
    }
  }

  React.useEffect(() => {
    if (!isOpen) {
      setShowSuggestions(false)
      setSuggestionQuery("")
    }
  }, [isOpen])

  // Auto-scroll to bottom of chat
  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [messages, isLoading, isListening])

  const isStepping = steps.length > 0

  return (
    <div
      className={cn(
        "relative z-10 flex h-full shrink-0 flex-col bg-popover/95 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden",
        isOpen
          ? "w-85 opacity-100 border-l border-border shadow-lg"
          : "w-0 opacity-0 border-l-transparent shadow-none pointer-events-none"
      )}
    >
      <div className="w-85 h-full flex flex-col shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border bg-card h-12 pl-4 pr-2">
        <div className="flex items-center gap-2">
          <span className="font-heading text-md font-bold tracking-wider italic text-foreground normal-case underline underline-offset-1 decoration-1 decoration-destructive select-none">
            Quester
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon-sm"
            className="rounded-none bg-muted text-muted-foreground hover:text-destructive"
            onClick={onClearChat}
            disabled={isLoading || isStepping}
            title="Clear Chat History"
          >
            <TrashIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="rounded-none bg-muted text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
            onClick={() => setSpeechEnabled(!speechEnabled)}
            title={speechEnabled ? "Mute Speech Feedback" : "Unmute Speech Feedback"}
          >
            {speechEnabled ? <SpeakerHighIcon /> : <SpeakerSlashIcon />}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="rounded-none bg-muted text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
            onClick={onClose}
            aria-label="Close Chat"
          >
            <XIcon />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 min-h-0">
        <ScrollArea className="h-full p-3">
          <div className="flex flex-col gap-3">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex flex-col gap-1 max-w-[85%] ${
                  msg.role === "user" ? "self-end items-end" : "self-start items-start"
                }`}
              >
                <div
                  className={`p-2.5 text-xs rounded-none border ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground border-transparent"
                      : "bg-muted text-foreground border-border"
                  }`}
                >
                  <div>{msg.content}</div>
                </div>
                <span className="text-[10px] text-muted-foreground select-none">
                  {msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            ))}
            {isLoading && (
              <div className="flex items-center gap-2 self-start rounded-none border border-border bg-muted p-2.5 text-xs text-muted-foreground">
                <CircleNotch className="size-3.5 animate-spin text-primary" />
                <span>Thinking...</span>
              </div>
            )}
            <div ref={scrollRef} />
          </div>
        </ScrollArea>
      </div>

      {speechError && (
        <div className="bg-destructive/15 border-t border-b border-destructive/20 px-3 py-2 text-[10px] text-destructive font-semibold select-none leading-normal">
          {speechError}
        </div>
      )}

      {/* Quick Actions (only visible when not in active stepper playback) */}
      {!isStepping && (
        <div className="flex gap-1.5 border-t border-border/40 p-2 bg-card/50">
          <Button
            variant="outline"
            size="sm"
            disabled={isLoading}
            onClick={() => onQuickAction("page")}
            className="flex-1 rounded-none border-border text-[10px] h-7 font-medium"
          >
            Summarize Page
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={isLoading || !hasOutline}
            onClick={() => onQuickAction("outline")}
            className="flex-1 rounded-none border-border text-[10px] h-7 font-medium disabled:opacity-50"
          >
            Overview Outline
          </Button>
        </div>
      )}

      {/* Stepper Controls Bar / Normal Form Input */}
      {isStepping ? (
        <div className="flex flex-col border-t border-border bg-card">
          {/* Autoplay timing progress bar */}
          <div className="w-full h-1 bg-muted rounded-none overflow-hidden select-none">
            <div
              style={{ width: `${autoplayProgress}%` }}
              className="h-full bg-destructive transition-all duration-100 ease-out"
            />
          </div>

          {/* Active explanation panel */}
          <div className="p-3 text-xs leading-normal italic text-muted-foreground border-b border-border bg-muted/20 select-none">
            <div className="font-semibold mb-1 text-[9px] uppercase tracking-wider text-muted-foreground select-none">
              Step {currentStepIndex + 1} of {steps.length} (Page {steps[currentStepIndex]?.page}):
            </div>
            <div>{steps[currentStepIndex]?.explanation}</div>
          </div>

          {/* Stepper buttons */}
          <div className="flex items-center justify-between p-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onPrevStep}
              disabled={currentStepIndex === 0}
              className="rounded-none h-8 text-xs font-semibold"
            >
              <CaretLeft className="mr-1 size-3.5" />
              Prev
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleAutoplay}
              className="rounded-none h-8 text-xs font-semibold text-foreground bg-muted hover:bg-foreground/10"
            >
              {isAutoplayActive ? (
                <>
                  <Pause className="mr-1 size-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="mr-1 size-3.5" />
                  Autoplay
                </>
              )}
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={onNextStep}
              disabled={currentStepIndex === steps.length - 1}
              className="rounded-none h-8 text-xs font-semibold"
            >
              Next
              <CaretRight className="ml-1 size-3.5" />
            </Button>

            <Button
              variant="destructive"
              size="sm"
              onClick={onExitStepper}
              className="rounded-none h-8 text-xs font-semibold"
            >
              Exit
            </Button>
          </div>
        </div>
      ) : isListening ? (
        <div className="flex flex-col justify-between border-t border-border bg-card p-3 h-fit">
          <div className="flex items-start justify-between w-full">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-none bg-destructive opacity-75"></span>
                <span className="relative inline-flex rounded-none h-2 w-2 bg-destructive"></span>
              </span>
              <span className="font-heading text-[10px] font-semibold tracking-wider text-foreground italic uppercase select-none">
                Listening...
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onToggleListening}
              className="h-6 w-6 rounded-none bg-muted text-muted-foreground hover:text-destructive hover:bg-destructive/10 border border-transparent"
              title="Cancel Voice Input"
            >
              <XIcon className="size-4" />
            </Button>
          </div>
          
          {/* Full width waveform */}
          <div 
            ref={waveContainerRef}
            className="flex items-end justify-between w-full h-6 px-1 mt-2"
          >
            {Array.from({ length: 20 }).map((_, idx) => (
              <span 
                key={idx}
                style={{ 
                  transformOrigin: "bottom", 
                  transform: "scaleY(0.25)",
                  transition: "transform 0.05s ease-out" 
                }} 
                className="w-1 h-5 bg-destructive/80"
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="relative flex flex-col border-t border-border bg-card">
          {/* Pinned page badges & quick pin current page */}
          <div className="flex flex-wrap items-center gap-1.5 px-3 py-1.5 bg-muted/40 border-b border-border/40 text-[10px] text-muted-foreground select-none">
            {pinnedPages.length === 0 && !pinnedPages.includes(currentPage) && (
              <span className="text-[9px] text-muted-foreground">Type @ to pin pages:</span>
            )}
            
            {!pinnedPages.includes(currentPage) && (
              <button
                type="button"
                onClick={() => onTogglePinPage(currentPage)}
                className="px-1.5 py-0.5 rounded-none border border-border bg-background text-muted-foreground hover:bg-muted text-[9px] font-semibold tracking-wide transition-colors duration-150 cursor-pointer"
              >
                + @{currentPage} (Current)
              </button>
            )}

            {pinnedPages.map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => onTogglePinPage(pageNum)}
                className="px-1.5 py-0.5 rounded-none border border-primary/20 bg-primary/10 text-sidebar-primary hover:bg-destructive/10 hover:text-destructive hover:border-destructive/20 text-[9px] font-semibold tracking-wide transition-colors duration-150 cursor-pointer flex items-center gap-1"
                title={`Unpin Page ${pageNum}`}
              >
                @{pageNum}
                <span className="text-[10px] leading-none">×</span>
              </button>
            ))}
          </div>

          {/* Autocomplete suggestion popover */}
          {showSuggestions && filteredSuggestions.length > 0 && (
            <div className="absolute bottom-full left-3 right-3 mb-2 z-30 flex flex-col border border-border bg-popover text-popover-foreground shadow-lg rounded-none max-h-48 overflow-y-auto select-none">
              <div className="px-3 py-1 border-b border-border/40 bg-muted/50 text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">
                Pin Page Suggestions
              </div>
              {filteredSuggestions.map((s, idx) => (
                <div
                  key={idx}
                  onClick={() => selectSuggestion(s.page)}
                  className={`flex items-center justify-between p-2 px-3 text-xs cursor-pointer transition-colors duration-150 ${
                    idx === suggestionIndex
                      ? "bg-accent text-accent-foreground"
                      : "hover:bg-accent/50 hover:text-accent-foreground"
                  }`}
                >
                  <span className="font-medium truncate max-w-[70%]">{s.label}</span>
                  {s.subtitle && (
                    <span className="text-[10px] text-muted-foreground font-mono">{s.subtitle}</span>
                  )}
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (inputText.trim()) {
                onSendMessage(inputText)
              }
            }}
            className="flex items-center gap-1.5 p-3"
          >
            {isVoiceSupported && (
              <Button
                type="button"
                variant={isListening ? "destructive" : "outline"}
                size="icon"
                className="h-9 w-9 shrink-0 rounded-none border-border shadow-sm"
                onClick={onToggleListening}
                title={isListening ? "Stop recording" : "Ask with Voice"}
              >
                {isListening ? (
                  <MicrophoneSlashIcon className="size-4 animate-bounce" />
                ) : (
                  <MicrophoneIcon className="size-4" />
                )}
              </Button>
            )}
            <Input
              value={inputText}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={isListening ? "Listening..." : "Ask AI or type @ to pin..."}
              disabled={isLoading || isListening}
              className="h-9 flex-1 rounded-none border-border bg-background text-xs"
            />
            <Button
              type="submit"
              size="icon"
              disabled={!inputText.trim() || isLoading || isListening}
              className="h-9 w-9 shrink-0 rounded-none bg-primary text-primary-foreground shadow-sm"
            >
              <PaperPlaneRightIcon className="size-4" />
            </Button>
          </form>
        </div>
      )}
      </div>
    </div>
  )
}
