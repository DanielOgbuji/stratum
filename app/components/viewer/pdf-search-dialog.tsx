import { useState, useCallback, useRef, useEffect } from "react"
import {
  MagnifyingGlassIcon,
  XIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CircleNotchIcon,
  BackspaceIcon,
  CaretUpIcon,
  CaretDownIcon,
} from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import { useClearAnimation } from "~/hooks/viewer/use-clear-animation"
import { DigitCount } from "~/components/viewer/digit-count"
import type { SearchPageResult } from "~/hooks/viewer/use-search-results"

interface PdfSearchDialogProps {
  open: boolean
  onClose: () => void
  onSearch: (query: string) => void
  onClear: () => void
  onNavigate: (direction: "next" | "prev") => void
  onResultClick: (page: number) => void
  searching?: boolean
  totalHits?: number
  searchResults?: SearchPageResult[]
  currentPage?: number
}

function SearchResultList({
  results,
  currentPage,
  onResultClick,
}: Readonly<{
  results: SearchPageResult[]
  currentPage?: number
  onResultClick: (page: number) => void
}>) {
  return (
    <div className="max-h-64 overflow-y-auto">
      {results.map((result) => (
        <button
          key={result.page}
          type="button"
          className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors hover:bg-accent ${
            currentPage === result.page ? "bg-accent" : ""
          }`}
          onClick={() => onResultClick(result.page)}
        >
          <div className="min-w-0 flex-1">
            {result.section && (
              <div className="truncate text-[11px] leading-tight text-muted-foreground">
                {result.section}
              </div>
            )}
            <div className="text-[11px] leading-tight text-muted-foreground">
              {result.hitCount} hit{result.hitCount === 1 ? "" : "s"}
            </div>
          </div>
          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-foreground">
            P. {result.page}
          </span>
        </button>
      ))}
    </div>
  )
}

export function PdfSearchDialog({
  open,
  onClose,
  onSearch,
  onClear,
  onNavigate,
  onResultClick,
  searching = false,
  totalHits = -1,
  searchResults = [],
  currentPage,
}: Readonly<PdfSearchDialogProps>) {
  const [query, setQuery] = useState("")
  const [isListExpanded, setIsListExpanded] = useState(true)
  const inputRef = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const mirrorRef = useRef<HTMLDivElement>(null)
  const placeholderRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const { triggerClear, cancelClear } = useClearAnimation({ wrapperRef, mirrorRef, placeholderRef, glowRef })

  useEffect(() => {
    let focusTimer: ReturnType<typeof setTimeout> | undefined
    if (open) {
      focusTimer = setTimeout(() => inputRef.current?.focus(), 50)
      setQuery("")
      setIsListExpanded(true)
    }
    return () => {
      if (focusTimer) clearTimeout(focusTimer)
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    globalThis.addEventListener("keydown", handleKeyDown)
    return () => globalThis.removeEventListener("keydown", handleKeyDown)
  }, [open, onClose])

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      cancelClear()
      const value = e.target.value
      setQuery(value)
      wrapperRef.current?.classList.toggle("has-value", value.length > 0)
      if (mirrorRef.current) mirrorRef.current.textContent = value.replaceAll(' ', "\u00a0")
      if (debounceRef.current) clearTimeout(debounceRef.current)
      if (value.trim()) {
        debounceRef.current = setTimeout(() => onSearch(value.trim()), 300)
      } else {
        onClear()
      }
    },
    [onSearch, onClear, cancelClear]
  )

  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter" && query.trim() && searchResults.length > 0) {
        e.preventDefault()
        onResultClick(searchResults[0].page)
      }
    },
    [query, onResultClick, searchResults]
  )

  const handleClearOrClose = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (query) {
      triggerClear(query, () => setQuery(""))
      onClear()
      inputRef.current?.focus(); inputRef.current?.setSelectionRange(0, 0)
    } else onClose()
  }, [query, onClear, onClose, triggerClear])

  useEffect(() => {
    if (searchResults.length > 0) setIsListExpanded(true)
  }, [searchResults])
  if (!open) return null

  const showResults = !!(query.trim() && !searching && searchResults.length > 0)

  return (
    <div className="absolute right-3 top-14 z-40 w-80">
      <div className="flex flex-col border border-border bg-popover/95 shadow-lg backdrop-blur-md">
        <div className="flex items-center pl-2">
          {searching ? (
            <CircleNotchIcon className="mr-2 size-4 shrink-0 animate-spin text-muted-foreground" />
          ) : (
            <MagnifyingGlassIcon className="mr-2 size-4 shrink-0 text-muted-foreground" />
          )}
          <div ref={wrapperRef} className={`t-clear flex-1 h-7 min-w-0${query ? " has-value" : ""}`}>
            <input ref={inputRef} value={query} onChange={handleInputChange}
              onKeyDown={handleInputKeyDown}
              className="h-full w-full border-0 bg-transparent px-0 text-xs outline-none"
              aria-label="Search document"
            />
            <div ref={mirrorRef} className="t-clear-mirror text-xs text-foreground" aria-hidden="true" />
            <div ref={placeholderRef} className="t-clear-placeholder text-xs text-muted-foreground" aria-hidden="true">
              Search...
            </div>
            <div ref={glowRef} className="t-clear-glow" aria-hidden="true" />
          </div>
          <div className="ml-2 mr-1 flex items-center gap-1 text-xs text-muted-foreground">
            {searching && <span className="tabular-nums">...</span>}
            {!searching && totalHits >= 0 && query.trim() && <DigitCount value={totalHits} className="whitespace-nowrap" />}
          </div>
          {query.trim() && (
            <>
              <Button variant="ghost" size="icon-xs" onClick={() => onNavigate("prev")}
                aria-label="Previous match" className="size-7 hover:bg-accent">
                <CaretLeftIcon className="size-3.5" />
              </Button>
              <Button variant="ghost" size="icon-xs" onClick={() => onNavigate("next")}
                aria-label="Next match" className="size-7 hover:bg-accent">
                <CaretRightIcon className="size-3.5" />
              </Button>
            </>
          )}
          <Button variant="ghost" size="icon-xs" onClick={handleClearOrClose}
            aria-label={query ? "Clear search" : "Close search"} className="size-7 hover:bg-accent">
            {query ? <BackspaceIcon className="size-3.5" /> : <XIcon className="size-3.5" />}
          </Button>
        </div>
        {showResults && (
          <>
            <button type="button"
              className="flex items-center gap-1.5 border-t border-border px-3 py-1 text-[11px] text-muted-foreground hover:bg-accent transition-colors"
              onClick={() => setIsListExpanded((v) => !v)}>
              <span className="flex-1 text-left">
                {searchResults.length} page{searchResults.length === 1 ? "" : "s"}
              </span>
              {isListExpanded ? <CaretUpIcon className="size-3 shrink-0" /> : <CaretDownIcon className="size-3 shrink-0" />}
            </button>
            {isListExpanded && <SearchResultList results={searchResults} currentPage={currentPage} onResultClick={onResultClick} />}
          </>
        )}
      </div>
    </div>
  )
}
