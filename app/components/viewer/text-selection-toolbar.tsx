import { useState, useCallback, useEffect, useRef } from "react"
import { CopySimpleIcon, ChatCircleTextIcon, XIcon, CheckIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import { Separator } from "~/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "~/components/ui/tooltip"

interface TextSelectionToolbarProps {
  containerRef: React.RefObject<HTMLDivElement | null>
  controlsPosition: "top" | "bottom" | "hidden"
  currentPage: number
  onAddToChat?: (text: string, page: number) => void
}

function SelectionButton({
  tooltip,
  onClick,
  children,
}: Readonly<{
  tooltip: string
  onClick: () => void
  children: React.ReactNode
}>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="sm" onClick={onClick}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}

function readPageAttr(el: Element): number | null {
  for (const attr of ["pagenumber", "number", "data-page"]) {
    const v = el.getAttribute(attr)
    if (v) { const n = Number.parseInt(v, 10); if (!Number.isNaN(n)) return n }
  }
  return null
}

function resolvePageFromNode(anchor: Node | null): number | null {
  let el: Element | null = anchor instanceof Element ? anchor : anchor?.parentElement ?? null
  while (el) {
    const n = readPageAttr(el)
    if (n !== null) return n
    el = el.parentElement
  }
  const base: Element | null = anchor instanceof Element ? anchor : anchor?.parentElement ?? null
  if (base) {
    const closestEl = base.closest("[pagenumber], [number], [data-page]")
    if (closestEl) { const n = readPageAttr(closestEl); if (n !== null) return n }
  }
  return null
}

function resolvePageFromRect(): number | null {
  const sel = document.getSelection()
  if (!sel || sel.rangeCount === 0) return null
  try {
    const range = sel.getRangeAt(0)
    const rect = range.getBoundingClientRect()
    if (!rect || (rect.width === 0 && rect.height === 0)) return null
    const midX = rect.left + rect.width / 2
    const midY = rect.top + rect.height / 2
    const pages = document.querySelectorAll("[pagenumber], [number], [data-page], .df-page, .df-page-front, .df-page-back")
    for (const page of pages) {
      const pr = page.getBoundingClientRect()
      if (midX >= pr.left && midX <= pr.right && midY >= pr.top && midY <= pr.bottom) {
        const n = readPageAttr(page)
        if (n !== null) return n
      }
    }
  } catch {
    // getBoundingClientRect can throw
  }
  return null
}

export function TextSelectionToolbar({
  containerRef,
  controlsPosition,
  currentPage,
  onAddToChat,
}: Readonly<TextSelectionToolbarProps>) {
  const [visible, setVisible] = useState(false)
  const [copied, setCopied] = useState(false)
  const selectedTextRef = useRef("")
  const hideTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pageNumberRef = useRef<number | null>(null)

  const checkSelection = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
    const sel = document.getSelection()
    const text = sel?.toString()?.trim() ?? ""
    if (!text || !containerRef.current) {
      setVisible(false)
      selectedTextRef.current = ""
      pageNumberRef.current = null
      return
    }
    if (
      sel &&
      containerRef.current.contains(sel.anchorNode) &&
      containerRef.current.contains(sel.focusNode)
    ) {
      selectedTextRef.current = text
      pageNumberRef.current =
        resolvePageFromNode(sel.anchorNode) ?? resolvePageFromRect()
      setVisible(true)
    } else {
      setVisible(false)
      selectedTextRef.current = ""
      pageNumberRef.current = null
    }
  }, [containerRef])

  useEffect(() => {
    document.addEventListener("selectionchange", checkSelection)
    return () => document.removeEventListener("selectionchange", checkSelection)
  }, [checkSelection])

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(selectedTextRef.current)
    } catch {
      return
    }
    setCopied(true)
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
    copiedTimerRef.current = setTimeout(() => setCopied(false), 1500)
  }, [])

  const clearSelection = useCallback(() => {
    document.getSelection()?.removeAllRanges()
    setVisible(false)
    selectedTextRef.current = ""
  }, [])

  const handleAddToChat = useCallback(() => {
    const page = pageNumberRef.current ?? resolvePageFromRect() ?? currentPage
    onAddToChat?.(selectedTextRef.current, page)
    clearSelection()
  }, [onAddToChat, clearSelection, currentPage])

  const handleCancel = useCallback(() => {
    clearSelection()
  }, [clearSelection])

  const className = `absolute left-1/2 z-20 flex h-9 max-w-[95%] -translate-x-1/2 items-center gap-1 overflow-x-auto bg-popover/80 px-1 whitespace-nowrap text-popover-foreground ring-1 ring-foreground/10 select-none **:data-[slot=separator]:bg-foreground/8 before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 ${(!visible || controlsPosition === "hidden") ? "hidden!" : ""}`

  return (
    <TooltipProvider delayDuration={300}>
      <div
        data-visible={visible}
        className={className}
        style={{
          bottom: controlsPosition === "top" ? "calc(3.0625rem + 3.25rem + 4px)" : "calc(12px + 2.5rem + 4px)",
          top: "auto",
        }}
      >
        <SelectionButton tooltip={copied ? "Copied" : "Copy text"} onClick={handleCopy}>
          {copied ? <CheckIcon className="text-sidebar-primary" /> : <CopySimpleIcon />}
          {copied ? "Copied" : "Copy"}
        </SelectionButton>
        <Separator orientation="vertical" />
        <SelectionButton tooltip="Add text to chat" onClick={handleAddToChat}>
          <ChatCircleTextIcon />
          Chat
        </SelectionButton>
        <Separator orientation="vertical" />
        <SelectionButton tooltip="Clear selection" onClick={handleCancel}>
          <XIcon />
        </SelectionButton>
      </div>
    </TooltipProvider>
  )
}
