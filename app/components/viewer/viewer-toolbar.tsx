import * as React from "react"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "~/components/ui/tooltip"
import { Separator } from "~/components/ui/separator"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { cn } from "~/lib/utils"
import {
  CaretLeftIcon,
  CaretRightIcon,
  CaretDoubleLeftIcon,
  CaretDoubleRightIcon,
  MagnifyingGlassPlusIcon,
  MagnifyingGlassMinusIcon,
  CameraIcon,
  VideoCameraIcon,
  PlayIcon,
  PauseIcon,
  CornersOutIcon,
  SpeakerHighIcon,
  SpeakerXIcon,
  DotsThreeIcon,
  ArrowFatLineUpIcon,
  ArrowFatLineDownIcon,
  EyeSlashIcon,
} from "@phosphor-icons/react"

interface ViewerToolbarProps {
  currentPage: number
  currentPageLabel?: string
  pageCount: number
  onPageChange: (page: number) => void
  onPageLabelChange?: (label: string) => void
  onPrevPage: () => void
  onNextPage: () => void
  onFirstPage: () => void
  onLastPage: () => void
  onZoomIn: () => void
  onZoomOut: () => void
  canZoomIn: boolean
  canZoomOut: boolean
  onTakeScreenshot: () => void
  onStartRecording: () => void
  recordingStatus: "idle" | "preparing" | "recording" | "finished"
  isReady: boolean
  // Sound
  soundEnabled?: boolean
  onToggleSound?: () => void
  // Position
  controlsPosition?: string
  onPositionChange?: (pos: "top" | "bottom" | "hidden") => void
}

// ─── Auto-play hook ───────────────────────────────────────────────────────────

const AUTOPLAY_INTERVAL_MS = 3500

function useAutoPlay(onNextPage: () => void) {
  const [isPlaying, setIsPlaying] = React.useState(false)
  const playTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(null)
  const onNextPageRef = React.useRef(onNextPage)

  React.useEffect(() => {
    onNextPageRef.current = onNextPage
  }, [onNextPage])

  const stop = React.useCallback(() => {
    if (playTimerRef.current) {
      clearInterval(playTimerRef.current)
      playTimerRef.current = null
    }
    setIsPlaying(false)
  }, [])

  const start = React.useCallback(() => {
    if (playTimerRef.current) return
    setIsPlaying(true)
    playTimerRef.current = setInterval(() => {
      onNextPageRef.current()
    }, AUTOPLAY_INTERVAL_MS)
  }, [])

  const toggle = React.useCallback(() => {
    if (playTimerRef.current) stop()
    else start()
  }, [start, stop])

  React.useEffect(() => stop, [stop])

  return { isPlaying, toggleAutoPlay: toggle }
}

// ─── Toolbar button with tooltip ─────────────────────────────────────────────

interface TBtnProps {
  tooltip: React.ReactNode
  variant?: React.ComponentProps<typeof Button>["variant"]
  size?: React.ComponentProps<typeof Button>["size"]
  onClick?: () => void
  disabled?: boolean
  className?: string
  children?: React.ReactNode
}

function TBtn({ tooltip, children, variant, size, onClick, disabled, className }: Readonly<TBtnProps>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant={variant ?? "ghost"} size={size ?? "icon"} onClick={onClick} disabled={disabled} className={className}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}

// ─── Page-number / label form ─────────────────────────────────────────────────

interface PageFormProps {
  currentPage: number
  currentPageLabel: string
  pageCount: number
  isReady: boolean
  onPageChange: (page: number) => void
  onPageLabelChange?: (label: string) => void
}

function getInputWidth(pageCount: number) {
  const d = (pageCount || 0).toString().length
  if (d >= 4) return "w-14"
  if (d >= 3) return "w-11"
  return "w-9"
}

function PageForm({
  currentPage,
  currentPageLabel,
  pageCount,
  isReady,
  onPageChange,
  onPageLabelChange,
}: Readonly<PageFormProps>) {
  // The input always tracks the physical page number
  const [inputValue, setInputValue] = React.useState(String(currentPage))
  const inputWidth = React.useMemo(() => getInputWidth(pageCount), [pageCount])

  React.useEffect(() => {
    setInputValue(String(currentPage))
  }, [currentPage])

  const commit = () => {
    const trimmed = inputValue.trim()
    const asNumber = Number.parseInt(trimmed, 10)
    if (!Number.isNaN(asNumber) && asNumber >= 1 && asNumber <= pageCount) {
      onPageChange(asNumber)
    } else if (onPageLabelChange && trimmed) {
      // Try resolving as a label string (e.g. "iv")
      onPageLabelChange(trimmed)
    } else {
      // Reset to current physical page number
      setInputValue(String(currentPage))
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        commit()
      }}
      className="flex shrink-0 items-center gap-1 px-0.5"
    >
      {/* Label badge: shown when page has a custom label e.g. "iv" */}
      {currentPageLabel && currentPageLabel !== String(currentPage) && (
        <span className="mb-px shrink-0 font-mono text-[11px] text-foreground select-none">
          {currentPageLabel}
        </span>
      )}
      <span className="mb-px shrink-0 font-mono text-[11px] text-muted-foreground select-none">(</span>
      <Input
        type="text"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onBlur={commit}
        disabled={!isReady || pageCount === 0}
        className={cn(
          "h-6 px-0 text-center font-mono text-[11px] transition-[width]",
          inputWidth
        )}
      />
      <span className="mb-px shrink-0 font-mono text-[11px] text-muted-foreground select-none">
        / {pageCount || "–"}
      </span>
      <span className="mb-px shrink-0 font-mono text-[11px] text-muted-foreground select-none">)</span>
    </form>
  )
}

// ─── Fullscreen helper ────────────────────────────────────────────────────────

function requestFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch((err: Error) => {
      console.error(`Fullscreen error: ${err.message}`)
    })
    return
  }
  document.exitFullscreen()
}

// ─── Main Toolbar ─────────────────────────────────────────────────────────────

export function ViewerToolbar({
  currentPage,
  currentPageLabel = "",
  pageCount,
  onPageChange,
  onPageLabelChange,
  onPrevPage,
  onNextPage,
  onFirstPage,
  onLastPage,
  onZoomIn,
  onZoomOut,
  canZoomIn,
  canZoomOut,
  onTakeScreenshot,
  onStartRecording,
  recordingStatus,
  isReady,
  soundEnabled = true,
  onToggleSound,
  controlsPosition = "bottom",
  onPositionChange,
}: Readonly<ViewerToolbarProps>) {
  const { isPlaying, toggleAutoPlay } = useAutoPlay(onNextPage)

  return (
    <TooltipProvider delayDuration={300}>
      <div className="viewer-toolbar absolute left-1/2 z-10 flex h-10 -translate-x-1/2 items-center gap-1 rounded-none bg-popover/80 px-1 text-popover-foreground ring-1 ring-foreground/10 select-none before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 **:data-[slot=separator]:bg-foreground/8"
        style={{ bottom: controlsPosition === "top" ? "auto" : "12px", top: controlsPosition === "top" ? "12px" : "auto" }}
      >
        {/* ── Navigation ── */}
        <TBtn tooltip="Previous page" onClick={onPrevPage} disabled={!isReady || currentPage <= 1}>
          <CaretLeftIcon />
        </TBtn>

        <PageForm
          currentPage={currentPage}
          currentPageLabel={currentPageLabel}
          pageCount={pageCount}
          isReady={isReady}
          onPageChange={onPageChange}
          onPageLabelChange={onPageLabelChange}
        />

        <TBtn tooltip="Next page" onClick={onNextPage} disabled={!isReady || currentPage >= pageCount}>
          <CaretRightIcon />
        </TBtn>

        <Separator orientation="vertical" />

        {/* ── Zoom ── */}
        <TBtn tooltip="Zoom out" onClick={onZoomOut} disabled={!isReady || !canZoomOut}>
          <MagnifyingGlassMinusIcon />
        </TBtn>
        <TBtn tooltip="Zoom in" onClick={onZoomIn} disabled={!isReady || !canZoomIn}>
          <MagnifyingGlassPlusIcon />
        </TBtn>

        <Separator orientation="vertical" />

        {/* ── Sound ── */}
        <TBtn tooltip={soundEnabled ? "Mute page-turn sound" : "Unmute page-turn sound"} onClick={onToggleSound}>
          {soundEnabled ? <SpeakerHighIcon /> : <SpeakerXIcon />}
        </TBtn>

        {/* ── Autoplay ── */}
        <TBtn
          tooltip={isPlaying ? "Pause autoplay" : "Autoplay"}
          variant={isPlaying ? "secondary" : "ghost"}
          onClick={toggleAutoPlay}
          disabled={!isReady || pageCount <= 1}
        >
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </TBtn>

        <Separator orientation="vertical" />

        {/* ── Utilities dropdown ── */}
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <DotsThreeIcon weight="bold" />
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>More actions</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="center" side={controlsPosition === "top" ? "bottom" : "top"}>
            <DropdownMenuItem onClick={onFirstPage} disabled={!isReady || currentPage <= 1}>
              <CaretDoubleLeftIcon className="mr-2 h-4 w-4" />
              First page
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onLastPage} disabled={!isReady || currentPage >= pageCount}>
              <CaretDoubleRightIcon className="mr-2 h-4 w-4" />
              Last page
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onTakeScreenshot} disabled={!isReady}>
              <CameraIcon className="mr-2 h-4 w-4" />
              Screenshot (Alt+Q)
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={onStartRecording}
              disabled={!isReady || recordingStatus !== "idle"}
              className={cn(recordingStatus === "recording" && "text-destructive")}
            >
              <VideoCameraIcon className="mr-2 h-4 w-4" />
              {recordingStatus === "idle" ? "Record loop (Alt+R)" : "Recording…"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={requestFullscreen}>
              <CornersOutIcon className="mr-2 h-4 w-4" />
              Fullscreen
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Separator orientation="vertical" />

        {/* ── Position switcher ── */}
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  {controlsPosition === "top" ? (
                    <ArrowFatLineUpIcon />
                  ) : (
                    <ArrowFatLineDownIcon />
                  )}
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>Toolbar position</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="center" side={controlsPosition === "top" ? "bottom" : "top"}>
            <DropdownMenuItem onClick={() => onPositionChange?.("top")}>
              <ArrowFatLineUpIcon className="mr-2 h-4 w-4" />
              Move to top
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onPositionChange?.("bottom")}>
              <ArrowFatLineDownIcon className="mr-2 h-4 w-4" />
              Move to bottom
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onPositionChange?.("hidden")}>
              <EyeSlashIcon className="mr-2 h-4 w-4" />
              Hide toolbar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </TooltipProvider>
  )
}
