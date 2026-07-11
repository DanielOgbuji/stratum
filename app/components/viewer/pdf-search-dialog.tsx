import { useState, useCallback, useRef, useEffect } from "react"
import {
  MagnifyingGlassIcon,
  XIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CircleNotchIcon,
  BackspaceIcon,
} from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import { useClearAnimation } from "~/hooks/viewer/use-clear-animation"
import { DigitCount } from "~/components/viewer/digit-count"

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
  const inputRef   = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // t-clear refs — wrapperRef targets the .t-clear element that directly
  // contains the <input>; the CSS `> input` selector depends on this.
  const wrapperRef     = useRef<HTMLDivElement>(null)
  const mirrorRef      = useRef<HTMLDivElement>(null)
  const placeholderRef = useRef<HTMLDivElement>(null)
  const glowRef        = useRef<HTMLDivElement>(null)

  const { triggerClear, cancelClear } = useClearAnimation({
    wrapperRef,
    mirrorRef,
    placeholderRef,
    glowRef,
  })

  /* eslint-disable react-hooks/set-state-in-effect -- resets query and manages focus/cleanup on open; not derived state */
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50)
      setQuery("")
    }
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [open])
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open, onClose])

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      cancelClear()
      const value = e.target.value
      setQuery(value)
      // has-value makes the real <input> glyphs transparent via -webkit-text-fill-color.
      // The mirror must show the text instead (gallery `sync` pattern).
      wrapperRef.current?.classList.toggle("has-value", value.length > 0)
      if (mirrorRef.current) {
        mirrorRef.current.textContent = value.replace(/ /g, "\u00a0")
      }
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
      triggerClear(query, () => setQuery(""))   // clear state after animation
      onClear()
      inputRef.current?.focus()
      inputRef.current?.setSelectionRange(0, 0)
    } else {
      onClose()
    }
  }, [query, onClear, onClose, triggerClear])

  if (!open) return null

  return (
    <div className="absolute right-3 top-3 z-40 w-80">
      {/*
        Outer bar: plain flex container — NOT .t-clear.
        Icon and buttons sit here so they are outside the clipping box.
      */}
      <div className="flex items-center border border-border bg-popover/95 pl-2 shadow-lg backdrop-blur-md">

        {searching ? (
          <CircleNotchIcon className="mr-2 size-4 shrink-0 animate-spin text-muted-foreground" />
        ) : (
          <MagnifyingGlassIcon className="mr-2 size-4 shrink-0 text-muted-foreground" />
        )}

        {/*
          .t-clear wraps ONLY the input area — spec requires the real <input>
          to be a DIRECT child so `.t-clear.has-value > input` applies.
          overflow:hidden here clips the glow to this region.
        */}
        <div
          ref={wrapperRef}
          className={`t-clear flex-1 h-7 min-w-0${query ? " has-value" : ""}`}
        >
          {/* Direct child <input> — CSS `> input` hides glyphs while mirror is live */}
          <input
            ref={inputRef}
            value={query}
            onChange={handleInputChange}
            onKeyDown={handleInputKeyDown}
            className="h-full w-full border-0 bg-transparent px-0 text-xs outline-none"
            aria-label="Search document"
          />

          {/* Mirror: cloned text that dissolves out on clear */}
          <div
            ref={mirrorRef}
            className="t-clear-mirror text-xs text-foreground"
            aria-hidden="true"
          />

          {/* Placeholder: fades in as the empty state */}
          <div
            ref={placeholderRef}
            className="t-clear-placeholder text-xs text-muted-foreground"
            aria-hidden="true"
          >
            Search...
          </div>

          {/* Glow: JS writes radial-gradient stack here each frame */}
          <div ref={glowRef} className="t-clear-glow" aria-hidden="true" />
        </div>

        {/* Hit count + navigation + close — all outside .t-clear */}
        <div className="ml-2 mr-1 flex items-center gap-1 text-xs text-muted-foreground">
          {searching && <span className="tabular-nums">...</span>}
          {!searching && totalHits >= 0 && query.trim() && (
            <DigitCount
              value={totalHits}
              className="whitespace-nowrap"
            />
          )}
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
          {query ? <BackspaceIcon className="size-3.5" /> : <XIcon className="size-3.5" />}
        </Button>
      </div>
    </div>
  )
}
