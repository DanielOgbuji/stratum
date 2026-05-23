import * as React from "react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "~/components/ui/tooltip";
import { Separator } from "~/components/ui/separator";
import { cn } from "~/lib/utils";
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
} from "@phosphor-icons/react";

interface ViewerToolbarProps {
  currentPage: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  onFirstPage: () => void;
  onLastPage: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  zoomValue: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  onTakeScreenshot: () => void;
  onStartRecording: () => void;
  recordingStatus: "idle" | "preparing" | "recording" | "finished";
  isReady: boolean;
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
  zoomValue,
  canZoomIn,
  canZoomOut,
  onTakeScreenshot,
  onStartRecording,
  recordingStatus,
  isReady,
}: ViewerToolbarProps) {
  const [inputVal, setInputVal] = React.useState(currentPage.toString());
  const [isPlaying, setIsPlaying] = React.useState(false);
  const playTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    setInputVal(currentPage.toString());
  }, [currentPage]);

  // Adjust input width dynamically based on the number of digits in pageCount
  const inputWidth = React.useMemo(() => {
    const digits = (pageCount || 0).toString().length;
    if (digits >= 4) return "w-12";
    if (digits >= 3) return "w-10";
    return "w-8";
  }, [pageCount]);

  const handlePageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pageNum = parseInt(inputVal);
    if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= pageCount) {
      onPageChange(pageNum);
    } else {
      setInputVal(currentPage.toString());
    }
  };

  const toggleAutoPlay = () => {
    if (isPlaying) {
      if (playTimerRef.current) {
        clearInterval(playTimerRef.current);
        playTimerRef.current = null;
      }
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      playTimerRef.current = setInterval(() => {
        onNextPage();
      }, 3500);
    }
  };

  React.useEffect(() => {
    return () => {
      if (playTimerRef.current) {
        clearInterval(playTimerRef.current);
      }
    };
  }, []);

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err: Error) => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  return (
    <TooltipProvider delayDuration={300}>
      <div className="viewer-toolbar absolute bottom-3 left-1/2 z-10 -translate-x-1/2 flex h-11 items-center gap-2 rounded-none bg-popover/70 px-2 text-popover-foreground shadow-md ring-1 ring-foreground/10 select-none before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 **:data-[slot=separator]:bg-foreground/5">
        {/* Pagination */}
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

        <form
          onSubmit={handlePageSubmit}
          className="flex items-center gap-1 px-0.5 shrink-0"
        >
          <Input
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            disabled={!isReady || pageCount === 0}
            className={cn(
              "h-6 text-center font-mono text-[11px] px-0 transition-[width]",
              inputWidth
            )}
          />
          <span className="text-[11px] mt-px text-muted-foreground shrink-0 select-none whitespace-nowrap">
            /
          </span>
          <span className="text-[11px] mt-px text-muted-foreground shrink-0 select-none whitespace-nowrap">
            {pageCount || "—"}
          </span>
        </form>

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

        {/* Autoplay */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={isPlaying ? "secondary" : "ghost"}
              size="icon"
              onClick={toggleAutoPlay}
              disabled={!isReady || pageCount <= 1}
            >
              {isPlaying ? <PauseIcon /> : <PlayIcon />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {isPlaying ? "Pause autoplay" : "Start autoplay"}
          </TooltipContent>
        </Tooltip>

        <Separator orientation="vertical" />

        {/* Zoom */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={onZoomOut}
              disabled={!isReady || !canZoomOut}
            >
              <MagnifyingGlassMinusIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom out</TooltipContent>
        </Tooltip>



        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={onZoomIn}
              disabled={!isReady || !canZoomIn}
            >
              <MagnifyingGlassPlusIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom in</TooltipContent>
        </Tooltip>

        <Separator orientation="vertical" />

        {/* Capture */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={onTakeScreenshot}
              disabled={!isReady}
            >
              <CameraIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Screenshot (Alt+Q)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={recordingStatus !== "idle" ? "destructive" : "ghost"}
              size="icon"
              onClick={onStartRecording}
              disabled={!isReady || recordingStatus !== "idle"}
              className={cn(
                recordingStatus === "recording" && "animate-pulse"
              )}
            >
              <VideoCameraIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Record loop (Alt+R)</TooltipContent>
        </Tooltip>

        <Separator orientation="vertical" />

        {/* Fullscreen */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleFullscreen}
            >
              <CornersOutIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Fullscreen</TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
}
