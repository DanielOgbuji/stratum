import { useState, useCallback, useRef, useEffect } from "react"
import {
  MagnifyingGlassIcon,
  XIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CircleNotchIcon,
} from "@phosphor-icons/react"
import { Input } from "~/components/ui/input"
import { Button } from "~/components/ui/button"
import { useClearAnimation } from "~/hooks/viewer/use-clear-animation"

interface PdfSearchDialogProps {
  open: boolean
  onClose: () => void
  onSearch: (query: string) => void
  onClear: () => void
  onNavigate: (direction: "next" | "prev") => void
  searching?: boolean
  totalHits?: number
}

export function PdfSearchDialog({
  open,
  onClose,
  onSearch,
  onClear,
  onNavigate,
  searching = false,
  totalHits = -1,
}: Readonly<PdfSearchDialogProps>) {
  const [query, setQuery] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // t-clear dissolve animation refs
  const wrapperRef = useRef<HTMLDivElement>(null)
  const mirrorRef = useRef<HTMLDivElement>(null)
  const placeholderRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)

  const { triggerClear } = useClearAnimation({
    wrapperRef,
    mirrorRef,
    placeholderRef,
    glowRef,
  })

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50)
      setQuery("")
    }
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [open])

  useEffect(() => {
    if (!open) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open, onClose])

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value
      setQuery(value)
      // Sync has-value class so the mirror/glyph hiding is always accurate
      if (wrapperRef.current) {
        wrapperRef.current.classList.toggle("has-value", value.length > 0)
      }
      if (debounceRef.current) clearTimeout(debounceRef.current)
      if (value.trim()) {
        debounceRef.current = setTimeout(() => onSearch(value.trim()), 300)
      } else {
        onClear()
      }
    },
    [onSearch, onClear]
  )

  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter" && query.trim()) {
        e.preventDefault()
        onNavigate("next")
      }
    },
    [query, onNavigate]
  )

  const handleClearOrClose = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (query) {
      // Fire dissolve animation before state wipe — animation owns the
      // class removal (.has-value / .is-clearing) so we don't touch them here.
      triggerClear(query)
      setQuery("")
      onClear()
      inputRef.current?.focus()
    } else {
      onClose()
    }
  }, [query, onClear, onClose, triggerClear])

  if (!open) return null

  return (
    <div className="absolute right-3 top-3 z-50 w-80">
      {/* t-clear wrapper — overflow:hidden clips glow to rounded box */}
      <div
        ref={wrapperRef}
        className={`t-clear flex items-center border border-border bg-popover/95 pl-2 shadow-lg backdrop-blur-md${query ? " has-value" : ""}`}
      >
        {searching ? (
          <CircleNotchIcon className="mr-2 size-4 shrink-0 animate-spin text-muted-foreground" />
        ) : (
          <MagnifyingGlassIcon className="mr-2 size-4 shrink-0 text-muted-foreground" />
        )}

        {/* Inner container scopes absolute layers (mirror/placeholder/glow)
            to the input region only — prevents overlap with the leading icon */}
        <div className="relative flex-1">
          {/* Real input — glyphs hidden via CSS when mirror is active */}
          <Input
            ref={inputRef}
            value={query}
            onChange={handleInputChange}
            onKeyDown={handleInputKeyDown}
            className="h-7 w-full border-0 bg-transparent px-0 text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
          />

          {/* Mirror: shows current text during fly-up phase */}
          <div
            ref={mirrorRef}
            className="t-clear-mirror text-xs text-foreground"
            aria-hidden="true"
          />

          {/* Placeholder: fades in as empty state after clear */}
          <div
            ref={placeholderRef}
            className="t-clear-placeholder text-xs text-muted-foreground"
            aria-hidden="true"
          >
            Search...
          </div>

          {/* Glow streak overlay — background written by JS each frame */}
          <div ref={glowRef} className="t-clear-glow" aria-hidden="true" />
        </div>

        <div className="ml-2 mr-1 flex items-center gap-1 text-xs text-muted-foreground">
          {searching ? (
            <span className="tabular-nums">...</span>
          ) : totalHits >= 0 && query.trim() ? (
            <span className="tabular-nums whitespace-nowrap">
              {totalHits > 0 ? `${totalHits}` : "0"}
            </span>
          ) : null}
        </div>
        {query.trim() && (
          <>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => onNavigate("prev")}
              aria-label="Previous match"
              className="size-7 hover:bg-accent"
            >
              <CaretLeftIcon className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => onNavigate("next")}
              aria-label="Next match"
              className="size-7 hover:bg-accent"
            >
              <CaretRightIcon className="size-3.5" />
            </Button>
          </>
        )}
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={handleClearOrClose}
          aria-label={query ? "Clear search" : "Close search"}
          className="size-7 hover:bg-accent"
        >
          <XIcon className="size-3.5" />
        </Button>
      </div>
    </div>
  )
}
