import {
  type ChangeEventHandler,
  type KeyboardEventHandler,
  type SubmitEventHandler,
  useEffect,
  useRef,
  useState,
  useMemo,
} from "react"
import {
  MicrophoneIcon,
  MicrophoneSlashIcon,
  PaperPlaneRightIcon,
} from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"
import type { PageSuggestion } from "~/hooks/ai/use-ai-page-suggestions"
import {
  getActiveAiInfo,
  GEMINI_MODELS,
  setActiveModel,
} from "~/lib/ai/gemini-client"
import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer"
import { usePDFPageThumbnail } from "~/hooks/use-pdf-page-thumbnail"
import { cn } from "~/lib/utils"

interface AIChatComposerProps {
  inputText: string
  isLoading: boolean
  isListening: boolean
  isVoiceSupported: boolean
  currentPage: number
  pinnedPages: number[]
  showSuggestions: boolean
  suggestions: PageSuggestion[]
  suggestionIndex: number
  canSend: boolean
  onSubmit: SubmitEventHandler<HTMLFormElement>
  onInputChange: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>
  onInputKeyDown: KeyboardEventHandler<HTMLInputElement | HTMLTextAreaElement>
  onToggleListening: () => void
  onTogglePinPage: (page: number) => void
  onSelectSuggestion: (page: number) => void
  pdfDocument: PDFDocumentProxy | null
  activeVisualPages: number[]
  toggleVisualPage: (pageNum: number) => void
  referencedPages: number[]
}

interface VisualComposerItemProps {
  pdfDocument: PDFDocumentProxy | null
  pageNumber: number
  isAutoSent: boolean
  isSelected: boolean
  onClick: () => void
}

function VisualComposerItem({
  pdfDocument,
  pageNumber,
  isAutoSent,
  isSelected,
  onClick,
}: VisualComposerItemProps) {
  const { canvasRef, loading, error } = usePDFPageThumbnail(
    pdfDocument,
    pageNumber
  )

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative flex h-6 cursor-pointer items-center gap-1 border px-1 text-left transition-all duration-150 focus-visible:outline-hidden",
        isSelected || isAutoSent
          ? "border-primary/20 bg-primary/10 text-sidebar-primary"
          : "border-border bg-background hover:bg-muted"
      )}
      title={isAutoSent ? `Page ${pageNumber} (Auto-attached)` : `Toggle image for Page ${pageNumber}`}
    >
      <div className="relative flex aspect-3/4 h-4.5 items-center justify-center overflow-hidden border border-border bg-card">
        <canvas
          ref={canvasRef}
          className={cn(
            "h-full w-full object-contain transition-opacity duration-300",
            loading || error ? "opacity-0" : "opacity-100"
          )}
        />
        {loading && <div className="absolute inset-0 bg-card" />}
      </div>
      <span className="font-mono text-[8.5px] font-semibold leading-none">
        IMG {pageNumber} {isAutoSent && "(Auto)"}
      </span>
      {isSelected && !isAutoSent && (
        <span className="text-[8.5px] text-muted-foreground ml-0.5">x</span>
      )}
    </button>
  )
}

export function AIChatComposer({
  inputText,
  isLoading,
  isListening,
  isVoiceSupported,
  currentPage,
  pinnedPages,
  showSuggestions,
  suggestions,
  suggestionIndex,
  canSend,
  onSubmit,
  onInputChange,
  onInputKeyDown,
  onToggleListening,
  onTogglePinPage,
  onSelectSuggestion,
  pdfDocument,
  activeVisualPages,
  toggleVisualPage,
  referencedPages,
}: Readonly<AIChatComposerProps>) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [activeModelName, setActiveModelName] = useState(() => getActiveAiInfo().model)

  const allAvailablePages = useMemo(() => {
    const pages = new Set<number>()
    pages.add(currentPage)
    referencedPages.forEach((p) => pages.add(p))
    return Array.from(pages).sort((a, b) => a - b)
  }, [currentPage, referencedPages])

  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return

    const measure = () => {
      textarea.style.height = "auto"
      const scrollHeight = textarea.scrollHeight
      
      const isMulti = scrollHeight > 38 || inputText.includes("\n")
      
      if (isMulti) {
        textarea.style.height = "78px"
      } else {
        textarea.style.height = "36px"
      }
    }

    measure()

    const observer = new ResizeObserver(() => {
      measure()
    })
    observer.observe(textarea)

    return () => {
      observer.disconnect()
    }
  }, [inputText])

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showSuggestions && suggestions.length > 0) {
      onInputKeyDown(event)
      return
    }

    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      if (canSend) {
        event.currentTarget.form?.requestSubmit()
      }
    }
  }

  const handleModelChange = (model: string) => {
    setActiveModel(model)
    setActiveModelName(getActiveAiInfo().model)
  }

  return (
    <div className="relative flex flex-col border-t border-border bg-card">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border/40 bg-muted/40 px-3 py-1 text-[10px] text-muted-foreground select-none min-h-9">
        {pinnedPages.length === 0 && !pinnedPages.includes(currentPage) && (
          <span className="text-[9px] text-muted-foreground">
            Type @ to pin pages:
          </span>
        )}

        {!pinnedPages.includes(currentPage) && (
          <button
            type="button"
            onClick={() => onTogglePinPage(currentPage)}
            className="cursor-pointer rounded-none border border-border bg-background px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-muted-foreground transition-colors duration-150 hover:bg-muted"
          >
            + @{currentPage} (Current)
          </button>
        )}

        {pinnedPages.map((pageNumber) => (
          <button
            key={pageNumber}
            type="button"
            onClick={() => onTogglePinPage(pageNumber)}
            className="flex cursor-pointer items-center gap-1 rounded-none border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-sidebar-primary transition-colors duration-150 hover:border-destructive/20 hover:bg-destructive/10 hover:text-destructive"
            title={`Unpin Page ${pageNumber}`}
          >
            @{pageNumber}
            <span className="text-[10px] leading-none mb-px">x</span>
          </button>
        ))}

        {allAvailablePages.length > 0 && (
          <>
            <div className="h-4 w-px bg-border/60 mx-0.5" />
            {allAvailablePages.map((pageNum) => {
              const isAutoSent = pageNum === currentPage
              const isSelected = activeVisualPages.includes(pageNum)
              return (
                <VisualComposerItem
                  key={pageNum}
                  pdfDocument={pdfDocument}
                  pageNumber={pageNum}
                  isAutoSent={isAutoSent}
                  isSelected={isSelected}
                  onClick={() => {
                    if (!isAutoSent) {
                      toggleVisualPage(pageNum)
                    }
                  }}
                />
              )
            })}
          </>
        )}
      </div>

      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute right-3 bottom-full left-3 z-30 mb-2 flex max-h-48 flex-col overflow-y-auto rounded-none border border-border bg-popover text-popover-foreground shadow-lg select-none">
          <div className="border-b border-border/40 bg-muted/50 px-3 py-1 text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
            Pin Page Suggestions
          </div>
          {suggestions.map((suggestion, index) => (
            <button
              key={`${suggestion.page}-${suggestion.label}`}
              type="button"
              onClick={() => onSelectSuggestion(suggestion.page)}
              className={`flex w-full cursor-pointer items-center justify-between p-2 px-3 text-xs transition-colors duration-150 ${
                index === suggestionIndex
                  ? "bg-accent text-accent-foreground"
                  : "hover:bg-accent/50 hover:text-accent-foreground"
              }`}
            >
              <span className="max-w-[70%] truncate text-left font-medium">
                {suggestion.label}
              </span>
              {suggestion.subtitle && (
                <span className="font-mono text-[10px] text-muted-foreground">
                  {suggestion.subtitle}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-1.5 p-1.5">
        <textarea
          ref={textareaRef}
          value={inputText}
          id="ai-chat-input"
          aria-label="message"
          onChange={onInputChange}
          onKeyDown={handleKeyDown}
          placeholder={
            isListening ? "Listening..." : "Ask AI or type @ to pin..."
          }
          disabled={isLoading || isListening}
          rows={1}
          className="min-h-9 max-h-[78px] w-full resize-none rounded-none border border-border bg-background px-3 py-2 text-xs transition-all duration-300 outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 md:text-xs dark:bg-input/30"
        />
        <div className="flex items-center justify-between gap-1.5 w-full">
          <Select value={activeModelName} onValueChange={handleModelChange}>
            <SelectTrigger className="h-9 min-w-36 max-w-[200px] rounded-none border border-input bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground outline-none transition-colors">
              <SelectValue placeholder="Select model" />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              {GEMINI_MODELS.map((m) => {
                const name = m.replace("models/", "").replace(":generateContent", "")
                return (
                  <SelectItem key={m} value={name}>
                    {name}
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-1.5">
            {isVoiceSupported && (
              <Button
                type="button"
                variant={isListening ? "destructive" : "outline"}
                size="icon"
                className="h-9 w-9 rounded-none border-border shadow-sm"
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
            <Button
              type="submit"
              size="icon"
              disabled={!canSend}
              className="h-9 w-9 rounded-none bg-primary text-primary-foreground shadow-sm"
            >
              <PaperPlaneRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      </form>
    </div>
  )
}
