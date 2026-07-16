import {
  type ChangeEventHandler,
  type KeyboardEventHandler,
  type SubmitEventHandler,
  useRef,
  useState,
  useMemo,
} from "react"
import type { PageSuggestion } from "~/hooks/ai/use-ai-page-suggestions"
import {
  getActiveAiInfo,
  setActiveModel,
} from "~/lib/ai/gemini-client"
import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer"
import { useAutoResizeTextarea } from "~/hooks/ai/use-auto-resize-textarea"
import { PageAttachmentsBar } from "./page-attachments-bar"
import { ComposerToolbar } from "./composer-toolbar"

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
  replyLevel: "default" | "high" | "max"
  onReplyLevelChange: (level: "default" | "high" | "max") => void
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
  pdfDocument: _pdfDocument,
  activeVisualPages,
  toggleVisualPage,
  referencedPages: _referencedPages,
  onRemoveReferencedPage,
  replyLevel,
  onReplyLevelChange,
}: Readonly<AIChatComposerProps>) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [activeModelName, setActiveModelName] = useState(() => getActiveAiInfo().model)

  const combinedPages = useMemo(() => {
    const pages = new Set<number>()
    for (const p of pinnedPages) pages.add(p)
    return Array.from(pages).sort((a, b) => a - b)
  }, [pinnedPages])

  useAutoResizeTextarea({ textareaRef, inputText })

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
      <PageAttachmentsBar
        combinedPages={combinedPages}
        currentPage={currentPage}
        pinnedPages={pinnedPages}
        activeVisualPages={activeVisualPages}
        isLoading={isLoading}
        onTogglePinPage={onTogglePinPage}
        onRemoveReferencedPage={onRemoveReferencedPage}
        toggleVisualPage={toggleVisualPage}
      />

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
        <ComposerToolbar
          activeModelName={activeModelName}
          onModelChange={handleModelChange}
          replyLevel={replyLevel}
          onReplyLevelChange={onReplyLevelChange}
          isVoiceSupported={isVoiceSupported}
          isListening={isListening}
          isLoading={isLoading}
          canSend={canSend}
          disabled={disabled}
          onToggleListening={onToggleListening}
          onAbort={onAbort}
        />
      </form>
    </div>
  )
}
