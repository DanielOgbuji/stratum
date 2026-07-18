import { useCallback } from "react"
import { Separator } from "~/components/ui/separator"
import { TooltipProvider } from "~/components/ui/tooltip"
import {
  CaretLeftIcon,
  CaretRightIcon,
  MagnifyingGlassPlusIcon,
  MagnifyingGlassMinusIcon,
  PlayIcon,
  PauseIcon,
  SpeakerHighIcon,
  SpeakerXIcon,
  SparkleIcon,
  CursorTextIcon,
} from "@phosphor-icons/react"
import { useAutoPlay } from "~/hooks/use-autoplay"
import { ToolbarButton } from "./toolbar-button"
import { PageForm } from "./page-form"
import { ToolbarUtilitiesMenu } from "./toolbar-utilities-menu"
import { ToolbarPositionSwitcher } from "./toolbar-position-switcher"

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
  // Select mode
  isSelectMode?: boolean
  onToggleSelectMode?: () => void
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
  isSelectMode,
  onToggleSelectMode,
}: Readonly<ViewerToolbarProps>) {
  const { isPlaying, toggleAutoPlay } = useAutoPlay(onNextPage)
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((error: Error) => {
        console.error(`Fullscreen error: ${error.message}`)
      })
      return
    }
    void document.exitFullscreen()
  }, [])

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className="viewer-toolbar absolute left-1/2 z-10 flex h-10 max-w-[95%] -translate-x-1/2 scrollbar-none items-center gap-1 overflow-x-auto bg-popover/80 px-1 whitespace-nowrap text-popover-foreground ring-1 ring-foreground/10 select-none before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 **:data-[slot=separator]:bg-foreground/8"
        style={{
          bottom: controlsPosition === "top" ? "auto" : "12px",
          top: controlsPosition === "top" ? "calc(3.0625rem + 12px)" : "auto",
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

        {/* ── Select text ── */}
        <ToolbarButton
          tooltip={isSelectMode ? "Exit text selection mode" : "Select text"}
          onClick={onToggleSelectMode}
          variant={isSelectMode ? "outline" : "ghost"}
        >
          <CursorTextIcon className={isSelectMode ? "text-sidebar-primary" : ""} />
        </ToolbarButton>

        <Separator orientation="vertical" />

        {/* ── Utilities dropdown ── */}
        <ToolbarUtilitiesMenu
          isReady={isReady}
          currentPage={currentPage}
          pageCount={pageCount}
          onFirstPage={onFirstPage}
          onLastPage={onLastPage}
          onTakeScreenshot={onTakeScreenshot}
          onStartRecording={onStartRecording}
          recordingStatus={recordingStatus}
          controlsPosition={controlsPosition}
          toggleFullscreen={toggleFullscreen}
        />

        <Separator orientation="vertical" />

        {/* ── AI Assistant ── */}
        <ToolbarButton
          tooltip="AI Assistant"
          onClick={onToggleAi}
          variant={isAiOpen ? "outline" : "ghost"}
          disabled={!isReady}
        >
          <SparkleIcon />
        </ToolbarButton>

        <Separator orientation="vertical" />

        {/* ── Position switcher ── */}
        <ToolbarPositionSwitcher
          controlsPosition={controlsPosition}
          onPositionChange={onPositionChange}
        />
      </div>
    </TooltipProvider>
  )
}
