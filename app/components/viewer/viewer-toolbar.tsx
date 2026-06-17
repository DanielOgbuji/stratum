import { useCallback } from "react"
import { Button } from "~/components/ui/button"
import { Separator } from "~/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "~/components/ui/tooltip"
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
  MagnifyingGlassIcon,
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
  SparkleIcon,
} from "@phosphor-icons/react"
import { useAutoPlay } from "~/hooks/use-autoplay"
import { ToolbarButton } from "./toolbar-button"
import { PageForm } from "./page-form"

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
  // AI
  isAiOpen?: boolean
  onToggleAi?: () => void
}

// ─── Fullscreen helper ────────────────────────────────────────────────────────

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
  isAiOpen,
  onToggleAi,
}: Readonly<ViewerToolbarProps>) {
  const { isPlaying, toggleAutoPlay } = useAutoPlay(onNextPage)
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((error: Error) => {
        console.error(`Fullscreen error: ${error.message}`)
      })
      return
    }
    document.exitFullscreen()
  }, [])

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className="viewer-toolbar absolute left-1/2 z-10 flex h-10 max-w-[95%] -translate-x-1/2 scrollbar-none items-center gap-1 overflow-x-auto bg-popover/80 px-1 whitespace-nowrap text-popover-foreground ring-1 ring-foreground/10 select-none before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 **:data-[slot=separator]:bg-foreground/8"
        style={{
          bottom: controlsPosition === "top" ? "auto" : "12px",
          top: controlsPosition === "top" ? "12px" : "auto",
        }}
      >
        {/* ── Navigation ── */}
        <ToolbarButton
          tooltip="Previous page"
          onClick={onPrevPage}
          disabled={!isReady || currentPage <= 1}
        >
          <CaretLeftIcon />
        </ToolbarButton>

        <PageForm
          currentPage={currentPage}
          currentPageLabel={currentPageLabel}
          pageCount={pageCount}
          isReady={isReady}
          onPageChange={onPageChange}
          onPageLabelChange={onPageLabelChange}
        />

        <ToolbarButton
          tooltip="Next page"
          onClick={onNextPage}
          disabled={!isReady || currentPage >= pageCount}
        >
          <CaretRightIcon />
        </ToolbarButton>

        <Separator orientation="vertical" />

        {/* ── Zoom ── */}
        <ToolbarButton
          tooltip="Zoom out"
          onClick={onZoomOut}
          disabled={!isReady || !canZoomOut}
        >
          <MagnifyingGlassMinusIcon />
        </ToolbarButton>
        <ToolbarButton
          tooltip="Zoom in"
          onClick={onZoomIn}
          disabled={!isReady || !canZoomIn}
        >
          <MagnifyingGlassPlusIcon />
        </ToolbarButton>

        <Separator orientation="vertical" />

        {/* ── Sound ── */}
        <ToolbarButton
          tooltip={
            soundEnabled ? "Mute page-turn sound" : "Unmute page-turn sound"
          }
          onClick={onToggleSound}
        >
          {soundEnabled ? <SpeakerHighIcon /> : <SpeakerXIcon />}
        </ToolbarButton>

        {/* ── Autoplay ── */}
        <ToolbarButton
          tooltip={isPlaying ? "Pause autoplay" : "Autoplay"}
          variant={isPlaying ? "secondary" : "ghost"}
          onClick={toggleAutoPlay}
          disabled={!isReady || pageCount <= 1}
        >
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </ToolbarButton>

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
          <DropdownMenuContent
            align="center"
            side={controlsPosition === "top" ? "bottom" : "top"}
          >
            <DropdownMenuItem
              onClick={onFirstPage}
              disabled={!isReady || currentPage <= 1}
            >
              <CaretDoubleLeftIcon className="mr-2 h-4 w-4" />
              First page
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={onLastPage}
              disabled={!isReady || currentPage >= pageCount}
            >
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
              className={cn(
                recordingStatus === "recording" && "text-destructive"
              )}
            >
              <VideoCameraIcon className="mr-2 h-4 w-4" />
              {recordingStatus === "idle"
                ? "Record loop (Alt+R)"
                : "Recording…"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={toggleFullscreen}>
              <CornersOutIcon className="mr-2 h-4 w-4" />
              Fullscreen
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Separator orientation="vertical" />

        {/* ── AI Assistant ── */}
        <ToolbarButton
          tooltip="AI Assistant"
          onClick={onToggleAi}
          variant={isAiOpen ? "secondary" : "ghost"}
          disabled={!isReady}
        >
          <SparkleIcon />
        </ToolbarButton>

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
          <DropdownMenuContent
            align="center"
            side={controlsPosition === "top" ? "bottom" : "top"}
          >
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
