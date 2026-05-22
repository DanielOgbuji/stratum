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
  CaretLeft,
  CaretRight,
  CaretDoubleLeft,
  CaretDoubleRight,
  MagnifyingGlassPlus,
  MagnifyingGlassMinus,
  Camera,
  VideoCamera,
  Play,
  Pause,
  CornersOut,
} from "@phosphor-icons/react";

interface ViewerToolbarProps {
  currentPage: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  onFirstPage: () => void;
  onLastPage: () => void;
  zoomRatio: number;
  onZoomChange: (zoom: number) => void;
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
  zoomRatio,
  onZoomChange,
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

  const handlePageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pageNum = parseInt(inputVal);
    if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= pageCount) {
      onPageChange(pageNum);
    } else {
      setInputVal(currentPage.toString());
    }
  };

  const handleZoomIn = () => {
    const next = Math.round((zoomRatio + 0.2) * 10) / 10;
    onZoomChange(Math.min(3.0, next));
  };

  const handleZoomOut = () => {
    const next = Math.round((zoomRatio - 0.2) * 10) / 10;
    onZoomChange(Math.max(1.1, next));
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
      <div className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 flex h-10 items-center gap-1 border border-border bg-card px-2 text-card-foreground select-none shadow-sm">
        {/* Pagination */}
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={onFirstPage}
          disabled={!isReady || currentPage <= 1}
        >
          <CaretDoubleLeft />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={onPrevPage}
          disabled={!isReady || currentPage <= 1}
        >
          <CaretLeft />
        </Button>

        <form
          onSubmit={handlePageSubmit}
          className="flex items-center gap-1 px-0.5"
        >
          <Input
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            disabled={!isReady || pageCount === 0}
            className="w-8 h-6 text-center font-mono text-[11px] px-0"
          />
          <span className="text-[11px] text-muted-foreground">
            / {pageCount || "—"}
          </span>
        </form>

        <Button
          variant="ghost"
          size="icon-xs"
          onClick={onNextPage}
          disabled={!isReady || currentPage >= pageCount}
        >
          <CaretRight />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={onLastPage}
          disabled={!isReady || currentPage >= pageCount}
        >
          <CaretDoubleRight />
        </Button>

        <Separator orientation="vertical" />

        {/* Autoplay */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={isPlaying ? "secondary" : "ghost"}
              size="icon-xs"
              onClick={toggleAutoPlay}
              disabled={!isReady || pageCount <= 1}
            >
              {isPlaying ? <Pause /> : <Play />}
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
              size="icon-xs"
              onClick={handleZoomOut}
              disabled={!isReady}
            >
              <MagnifyingGlassMinus />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom out</TooltipContent>
        </Tooltip>

        <span className="w-8 text-center text-[11px] font-mono text-muted-foreground">
          {Math.round(zoomRatio * 100)}%
        </span>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={handleZoomIn}
              disabled={!isReady}
            >
              <MagnifyingGlassPlus />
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
              size="icon-xs"
              onClick={onTakeScreenshot}
              disabled={!isReady}
            >
              <Camera />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Screenshot (Alt+Q)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={recordingStatus !== "idle" ? "destructive" : "ghost"}
              size="icon-xs"
              onClick={onStartRecording}
              disabled={!isReady || recordingStatus !== "idle"}
              className={cn(
                recordingStatus === "recording" && "animate-pulse"
              )}
            >
              <VideoCamera />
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
              size="icon-xs"
              onClick={handleFullscreen}
            >
              <CornersOut />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Fullscreen</TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
}
