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
} from "@phosphor-icons/react"

interface ViewerToolbarProps {
  currentPage: number
  pageCount: number
  onPageChange: (page: number) => void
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
}

interface PageNumberFormProps {
  currentPage: number
  pageCount: number
  isReady: boolean
  onPageChange: (page: number) => void
}

interface ToolbarTooltipButtonProps {
  tooltip: React.ReactNode
  variant?: React.ComponentProps<typeof Button>["variant"]
  size?: React.ComponentProps<typeof Button>["size"]
  onClick?: React.ComponentProps<typeof Button>["onClick"]
  disabled?: boolean
  className?: string
  children?: React.ReactNode
}

function getPageInputWidth(pageCount: number) {
  const digits = (pageCount || 0).toString().length

  if (digits >= 4) return "w-12"
  if (digits >= 3) return "w-10"
  return "w-8"
}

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
    if (playTimerRef.current) {
      return
    }

    setIsPlaying(true)
    playTimerRef.current = setInterval(() => {
      onNextPageRef.current()
    }, AUTOPLAY_INTERVAL_MS)
  }, [])

  const toggle = React.useCallback(() => {
    if (playTimerRef.current) {
      stop()
    } else {
      start()
    }
  }, [start, stop])

  React.useEffect(() => stop, [stop])

  return { isPlaying, toggleAutoPlay: toggle }
}

function PageNumberForm({
  currentPage,
  pageCount,
  isReady,
  onPageChange,
}: Readonly<PageNumberFormProps>) {
  const [inputValue, setInputValue] = React.useState(currentPage.toString())
  const inputWidth = React.useMemo(
    () => getPageInputWidth(pageCount),
    [pageCount]
  )

  const getValidPageNumber = (value: string) => {
    const pageNumber = Number.parseInt(value)
    if (!Number.isNaN(pageNumber) && pageNumber >= 1 && pageNumber <= pageCount) {
      return pageNumber
    }
    return null
  }

  React.useEffect(() => {
    setInputValue(currentPage.toString())
  }, [currentPage])

  const handlePageSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const pageNumber = getValidPageNumber(inputValue)
    if (pageNumber !== null) {
      onPageChange(pageNumber)
    } else {
      setInputValue(currentPage.toString())
    }
  }

  const handlePageBlur = () => {
    const pageNumber = getValidPageNumber(inputValue)
    if (pageNumber !== null) {
      onPageChange(pageNumber)
    } else {
      setInputValue(currentPage.toString())
    }
  }

  return (
    <form
      onSubmit={handlePageSubmit}
      className="flex shrink-0 items-center gap-1 px-0.5"
    >
      <Input
        type="text"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onBlur={handlePageBlur}
        disabled={!isReady || pageCount === 0}
        className={cn(
          "h-6 px-0 text-center font-mono text-[11px] transition-[width]",
          inputWidth
        )}
      />
      <span className="mt-px shrink-0 text-[11px] whitespace-nowrap text-muted-foreground select-none">
        /
      </span>
      <span className="mt-px shrink-0 text-[11px] whitespace-nowrap text-muted-foreground select-none">
        {pageCount || "-"}
      </span>
    </form>
  )
}

function ToolbarTooltipButton({
  tooltip,
  children,
  variant,
  size,
  onClick,
  disabled,
  className,
}: Readonly<ToolbarTooltipButtonProps>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant={variant}
          size={size}
          onClick={onClick}
          disabled={disabled}
          className={className}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}

function requestFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch((err: Error) => {
      console.error(`Error attempting to enable fullscreen: ${err.message}`)
    })
    return
  }

  document.exitFullscreen()
}

export function ViewerToolbar({
  currentPage,
  pageCount,
  onPageChange,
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
}: Readonly<ViewerToolbarProps>) {
  const { isPlaying, toggleAutoPlay } = useAutoPlay(onNextPage)

  return (
    <TooltipProvider delayDuration={300}>
      <div className="viewer-toolbar absolute bottom-3 left-1/2 z-10 flex h-12 -translate-x-1/2 items-center gap-2 rounded-none bg-popover/70 px-2 text-popover-foreground shadow-md ring-1 ring-foreground/10 select-none before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 **:data-[slot=separator]:bg-foreground/5">
        <Button
          variant="ghost"
          size="icon"
          onClick={onFirstPage}
          disabled={!isReady || currentPage <= 1}
        >
          <CaretDoubleLeftIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onPrevPage}
          disabled={!isReady || currentPage <= 1}
        >
          <CaretLeftIcon />
        </Button>

        <PageNumberForm
          currentPage={currentPage}
          pageCount={pageCount}
          isReady={isReady}
          onPageChange={onPageChange}
        />

        <Button
          variant="ghost"
          size="icon"
          onClick={onNextPage}
          disabled={!isReady || currentPage >= pageCount}
        >
          <CaretRightIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onLastPage}
          disabled={!isReady || currentPage >= pageCount}
        >
          <CaretDoubleRightIcon />
        </Button>

        <Separator orientation="vertical" />

        <ToolbarTooltipButton
          tooltip={isPlaying ? "Pause autoplay" : "Start autoplay"}
          variant={isPlaying ? "secondary" : "ghost"}
          size="icon"
          onClick={toggleAutoPlay}
          disabled={!isReady || pageCount <= 1}
        >
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </ToolbarTooltipButton>

        <Separator orientation="vertical" />

        <ToolbarTooltipButton
          tooltip="Zoom out"
          variant="ghost"
          size="icon"
          onClick={onZoomOut}
          disabled={!isReady || !canZoomOut}
        >
          <MagnifyingGlassMinusIcon />
        </ToolbarTooltipButton>

        <ToolbarTooltipButton
          tooltip="Zoom in"
          variant="ghost"
          size="icon"
          onClick={onZoomIn}
          disabled={!isReady || !canZoomIn}
        >
          <MagnifyingGlassPlusIcon />
        </ToolbarTooltipButton>

        <Separator orientation="vertical" />

        <ToolbarTooltipButton
          tooltip="Screenshot (Alt+Q)"
          variant="ghost"
          size="icon"
          onClick={onTakeScreenshot}
          disabled={!isReady}
        >
          <CameraIcon />
        </ToolbarTooltipButton>

        <ToolbarTooltipButton
          tooltip="Record loop (Alt+R)"
          variant={recordingStatus === "idle" ? "ghost" : "destructive"}
          size="icon"
          onClick={onStartRecording}
          disabled={!isReady || recordingStatus !== "idle"}
          className={cn(recordingStatus === "recording" && "animate-pulse")}
        >
          <VideoCameraIcon />
        </ToolbarTooltipButton>

        <Separator orientation="vertical" />

        <ToolbarTooltipButton
          tooltip="Fullscreen"
          variant="ghost"
          size="icon"
          onClick={requestFullscreen}
        >
          <CornersOutIcon />
        </ToolbarTooltipButton>
      </div>
    </TooltipProvider>
  )
}
