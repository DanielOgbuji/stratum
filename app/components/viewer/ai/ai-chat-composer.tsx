import {
  type ChangeEventHandler,
  type KeyboardEventHandler,
  type SubmitEventHandler,
  useEffect,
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
  contextSnippets: { page: number; text: string }[]
  onRemoveContextSnippet: (index: number) => void
}

const PILL_CLASS =
  "inline-flex items-center gap-0.5 rounded-sm bg-sidebar-primary/15 px-1 py-0 text-xs leading-relaxed font-medium text-sidebar-primary select-none whitespace-nowrap"

function escapeHtml(s: string): string {
  return s.replaceAll('&', "&amp;").replaceAll('<', "&lt;").replaceAll('>', "&gt;").replaceAll('"', "&quot;")
}

function pillHtml(snippet: { page: number; text: string }, index: number): string {
  const label = snippet.text.slice(0, 12) + (snippet.text.length > 12 ? "..." : "")
  return `<span contenteditable="false" data-index="${index}" class="${PILL_CLASS}"><span>${label}</span><button type="button" tabindex="-1" class="hover:text-sidebar-primary/70 transition-colors cursor-pointer"><svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 256 256"><path fill="currentColor" d="M205.66 194.34a8 8 0 0 1-11.32 11.32L128 139.31l-66.34 66.35a8 8 0 0 1-11.32-11.32L116.69 128L50.34 61.66a8 8 0 0 1 11.32-11.32L128 116.69l66.34-66.35a8 8 0 0 1 11.32 11.32L139.31 128Z"/></svg></button></span>`
}

function buildFullHtml(snippets: { page: number; text: string }[], encodedText: string): string {
  if (snippets.length === 0) return escapeHtml(encodedText)
  const parts = encodedText.split("\uFFFC")
  let html = escapeHtml(parts[0] ?? "")
  for (const [i] of snippets.entries()) {
    html += pillHtml(snippets[i], i) + escapeHtml(parts[i + 1] ?? "")
  }
  return html
}

function saveCursor(editor: HTMLDivElement): number | null {
  const sel = globalThis.getSelection()
  if (!sel?.rangeCount) return null
  const range = sel.getRangeAt(0)
  if (!editor.contains(range.commonAncestorContainer)) return null
  return textOffsetFromDom(editor, range.startContainer, range.startOffset)
}

function attachHandlers(editor: HTMLDivElement, removeRef: { current: (index: number) => void }) {
  editor.querySelectorAll("[data-index]").forEach((pill) => {
    const btn = pill.querySelector("button")
    if (!btn) return
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault()
      e.stopPropagation()
      const i = Number.parseInt((pill as HTMLElement).dataset.index ?? "", 10)
      if (!Number.isNaN(i)) removeRef.current(i)
    })
  })
}

function uniqueSorted(pages: number[]) { return [...new Set(pages)].sort((a, b) => a - b) }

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
  contextSnippets,
  onRemoveContextSnippet,
}: Readonly<AIChatComposerProps>) {
  const editorRef = useRef<HTMLDivElement>(null)
  const removeRef = useRef(onRemoveContextSnippet)
  removeRef.current = onRemoveContextSnippet
  const inputChangeRef = useRef(onInputChange)
  inputChangeRef.current = onInputChange
  const contextSnippetsRef = useRef(contextSnippets)
  contextSnippetsRef.current = contextSnippets
  const [activeModelName, setActiveModelName] = useState(() => getActiveAiInfo().model)
  const prevSnippetsJsonRef = useRef("")
  const prevInputTextRef = useRef(inputText)
  const combinedPages = useMemo(() => uniqueSorted(pinnedPages), [pinnedPages])
  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    const json = JSON.stringify(contextSnippets)
    if (json === prevSnippetsJsonRef.current && inputText === prevInputTextRef.current) return
    prevSnippetsJsonRef.current = json; prevInputTextRef.current = inputText

    const savedCursor = saveCursor(editor)
    editor.innerHTML = buildFullHtml(contextSnippets, inputText)
    attachHandlers(editor, removeRef)
    if (savedCursor !== null) setCursorAtTextOffset(editor, savedCursor)
  }, [contextSnippets, inputText])

  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return

    const onInput = () => {
      const text = textFromDom(editor)
      const needed = text.split("\uFFFC").length - 1
      for (let i = contextSnippetsRef.current.length - 1; i >= needed; i--) removeRef.current(i)
      if (text === "") {
        for (const node of Array.from(editor.childNodes)) {
          if (node.nodeType === Node.TEXT_NODE || (node instanceof HTMLElement && node.tagName === "BR")) node.remove()
        }
      }
      inputChangeRef.current({ target: { value: text }, currentTarget: { value: text } } as React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>)
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (showSuggestions && suggestions.length > 0) {
        onInputKeyDown(e as unknown as React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>)
        return
      }
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (canSend) editor.closest("form")?.requestSubmit() }
    }

    editor.addEventListener("input", onInput)
    editor.addEventListener("keydown", onKeyDown)
    return () => {
      editor.removeEventListener("input", onInput)
      editor.removeEventListener("keydown", onKeyDown)
    }
  }, [showSuggestions, suggestions.length, onInputKeyDown, canSend])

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
        <div
          ref={editorRef}
          contentEditable={!(disabled || isLoading || isListening)}
          role="textbox"
          aria-label="message"
          aria-multiline="true"
          aria-placeholder="Ask AI or type @ to pin..."
          suppressContentEditableWarning
          spellCheck
          className="min-h-9 max-h-32 w-full overflow-y-auto rounded-none border border-border bg-background px-3 py-2 text-xs leading-relaxed transition-all duration-300 outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 empty:before:cursor-text empty:before:text-muted-foreground empty:before:content-[attr(aria-placeholder)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 md:text-xs dark:bg-input/30 wrap-break-word whitespace-pre-wrap"
        />
        <ComposerToolbar
          activeModelName={activeModelName}
          onModelChange={(model) => {
            setActiveModel(model)
            setActiveModelName(getActiveAiInfo().model)
          }}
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

function textOffsetFromDom(editor: HTMLDivElement, container: Node, offset: number): number | null {
  let accumulated = 0
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT)
  let node: Text | null
  while ((node = walker.nextNode() as Text | null)) {
    if (node === container) return accumulated + offset
    accumulated += node.textContent?.length ?? 0
  }
  return null
}

function setCursorAtTextOffset(editor: HTMLDivElement, target: number) {
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT)
  let offset = 0
  let node: Text | null
  while ((node = walker.nextNode() as Text | null)) {
    const len = node.textContent?.length ?? 0
    if (target <= offset + len) {
      const sel = globalThis.getSelection()
      if (sel) {
        const range = document.createRange()
        range.setStart(node, target - offset)
        range.collapse(true)
        sel.removeAllRanges()
        sel.addRange(range)
      }
      return
    }
    offset += len
  }
}

function textFromDom(editor: HTMLDivElement): string {
  const parts: string[] = []
  let acc = ""
  for (const node of editor.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      acc += node.textContent ?? ""
    } else if (node instanceof HTMLElement && "index" in node.dataset) {
      parts.push(acc)
      acc = ""
    }
  }
  parts.push(acc)
  return parts.join("\uFFFC")
}
