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
  PlusIcon,
  PushPinIcon,
  Stop,
  XIcon,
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
import { usePDFPageThumbnail } from "~/hooks/viewer/use-pdf-page-thumbnail"
import { cn } from "~/lib/utils"

interface AIChatComposerProps {
  inputText: string
  isLoading: boolean
  isListening: boolean
  isVoiceSupported: boolean
  disabled?: boolean
  currentPage: number
  pinnedPages: number[]
  showSuggestions: boolean
  suggestions: PageSuggestion[]
  suggestionIndex: number
  canSend: boolean
  onAbort: () => void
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
  onRemoveReferencedPage: (pageNum: number) => void
}

interface UnifiedPagePillProps {
  pdfDocument: PDFDocumentProxy | null
  pageNumber: number
  isAutoSent: boolean
  isImageSelected: boolean
  onRemovePage: () => void
  onToggleImage: () => void
  disabled?: boolean
}

function UnifiedPagePill({
  pdfDocument,
  pageNumber,
  isAutoSent,
  isImageSelected,
  onRemovePage,
  onToggleImage,
  disabled = false,
}: Readonly<UnifiedPagePillProps>) {
  const { canvasRef, loading, error } = usePDFPageThumbnail(
    pdfDocument,
    pageNumber
  )

  let titleText = `Attach Page ${pageNumber} image screenshot`
  if (isAutoSent) {
    titleText = `Page ${pageNumber} image automatically attached`
  } else if (isImageSelected) {
    titleText = `Remove Page ${pageNumber} image attachment`
  }

  return (
    <div className="flex h-6 items-center border border-primary/20 bg-primary/5 text-[9px] font-semibold select-none rounded-none shadow-xs">
      {/* Page Number portion: click to remove page */}
      <button
        type="button"
        disabled={disabled}
        onClick={onRemovePage}
        className="flex h-full items-center gap-1 px-1.5 text-foreground hover:bg-destructive/10 hover:text-destructive transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50"
        title={`Remove Page ${pageNumber} context`}
      >
        <span>@{pageNumber}</span>
        <XIcon className="size-2.5 opacity-60" />
      </button>

      {/* Visual/Image portion: click to toggle image selection */}
      <button
        type="button"
        disabled={isAutoSent || disabled}
        onClick={onToggleImage}
        className={cn(
          "flex h-full items-center justify-center transition-colors duration-150 border-l border-border/40 hover:bg-muted/80 text-muted-foreground",
          (isImageSelected || isAutoSent) && "bg-primary/10 text-sidebar-primary disabled:hover:bg-primary/10",
          disabled && "disabled:pointer-events-none disabled:opacity-50"
        )}
        title={titleText}
      >
        <div className={cn(
          "relative flex aspect-3/4 h-full items-center justify-center overflow-hidden border border-border bg-card transition-all duration-200",
          !(isImageSelected || isAutoSent) && "opacity-40 grayscale hover:opacity-100 hover:grayscale-0"
        )}>
          <canvas
            ref={canvasRef}
            className={cn(
              "h-full w-full object-contain transition-opacity duration-300",
              loading || error ? "opacity-0" : "opacity-100"
            )}
          />
          {loading && <div className="absolute inset-0 bg-card" />}
        </div>
      </button>
    </div>
  )
}

export function AIChatComposer({
  inputText,
  isLoading,
  isListening,
  isVoiceSupported,
  disabled = false,
  currentPage,
  pinnedPages,
  showSuggestions,
  suggestions,
  suggestionIndex,
  canSend,
  onAbort,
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
  onRemoveReferencedPage,
}: Readonly<AIChatComposerProps>) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [activeModelName, setActiveModelName] = useState(() => getActiveAiInfo().model)

  const combinedPages = useMemo(() => {
    const pages = new Set<number>()
    pinnedPages.forEach((p) => pages.add(p))
    return Array.from(pages).sort((a, b) => a - b)
  }, [pinnedPages])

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
    <div className="relative flex flex-col border-t border-border">
      <div className="flex flex-wrap items-center gap-2 border-b border-border/40 bg-muted/50 px-1.5 pl-3 py-1 text-[10px] text-muted-foreground select-none min-h-9">
        <PushPinIcon className="text-sidebar-primary size-3 mt-px" />
        {combinedPages.length === 0 && !pinnedPages.includes(currentPage) && (
          <span className="flex items-center gap-0.5 text-[10px] mt-px italic text-muted-foreground">
            Type @ to pin pages:
          </span>
        )}

        {!pinnedPages.includes(currentPage) && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onTogglePinPage(currentPage)}
            className=" flex items-center gap-1 cursor-pointer rounded-none border border-border bg-transparent px-1.5 py-1 text-[9px] font-medium tracking-wide text-muted-foreground/70 transition-colors duration-150 hover:border-border/60 hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
          >
            <PlusIcon className="size-2.5" /> <span className="mt-px">@{currentPage} (Current)</span>
          </button>
        )}

        {combinedPages.map((pageNum) => {
          const isAutoSent = pageNum === currentPage
          const isImageSelected = activeVisualPages.includes(pageNum)
          const isPinned = pinnedPages.includes(pageNum)

          return (
            <UnifiedPagePill
              key={pageNum}
              pdfDocument={pdfDocument}
              pageNumber={pageNum}
              isAutoSent={isAutoSent}
              isImageSelected={isImageSelected}
              disabled={isLoading}
              onRemovePage={() => {
                if (isPinned) {
                  onTogglePinPage(pageNum)
                }
                onRemoveReferencedPage(pageNum)
              }}
              onToggleImage={() => {
                if (!isAutoSent) {
                  toggleVisualPage(pageNum)
                }
              }}
            />
          )
        })}
      </div>

      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute inset-x-0 bottom-full z-30 max-h-50 shadow-md ring-1 ring-foreground/10">
          <div className="pointer-events-none absolute inset-0 rounded-none bg-popover/70 backdrop-blur-2xl backdrop-saturate-150" />
          <div className="relative flex max-h-50 flex-col overflow-y-auto rounded-none border border-border text-popover-foreground select-none">
            {suggestions.map((suggestion, index) => (
              <button
                key={`${suggestion.page}-${suggestion.label}`}
                type="button"
                onClick={() => onSelectSuggestion(suggestion.page)}
                className={`flex w-full cursor-default items-center justify-between px-3 py-2 text-xs outline-hidden select-none hover:bg-foreground/10 focus:bg-accent focus:text-accent-foreground ${index === suggestionIndex && "bg-accent text-accent-foreground"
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
        </div>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-1.5 p-1.5 bg-card">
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
          disabled={disabled || isLoading || isListening}
          spellCheck
          rows={1}
          className="min-h-9 max-h-18 w-full resize-none rounded-none border border-border bg-background px-3 py-2.25 text-xs transition-all duration-300 outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 md:text-xs dark:bg-input/30"
        />
        <div className="flex items-center justify-between gap-1.5 w-full">
          <Select value={activeModelName} onValueChange={handleModelChange}>
            <SelectTrigger className="h-9 min-w-36 max-w-50 rounded-none border border-input bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground capitalize outline-none transition-colors">
              <SelectValue placeholder="Select model" />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              {GEMINI_MODELS.map((m) => {
                const name = m.replace("models/", "").replace(":generateContent", "")
                return (
                  <SelectItem key={m} value={name} className="capitalize">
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
                disabled={disabled}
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
            {isLoading ? (
              <Button
                type="button"
                size="icon"
                variant="destructive"
                onClick={onAbort}
                className="h-9 w-9 rounded-none shadow-sm"
              >
                <Stop className="size-4" />
              </Button>
            ) : (
              <Button
                type="submit"
                size="icon"
                disabled={!canSend}
                className="h-9 w-9 rounded-none bg-primary text-primary-foreground shadow-sm"
              >
                <PaperPlaneRightIcon className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}

