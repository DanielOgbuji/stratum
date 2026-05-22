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
  Sliders,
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
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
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
  isSidebarOpen,
  onToggleSidebar,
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
    onZoomChange(Math.min(3.0, zoomRatio + 0.2));
  };

  const handleZoomOut = () => {
    onZoomChange(Math.max(1.1, zoomRatio - 0.2));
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
      <div className="flex h-11 items-center justify-between border-t border-border bg-card px-4 text-card-foreground select-none">
        {/* Left: settings toggle */}
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={isSidebarOpen ? "secondary" : "ghost"}
                size="icon-sm"
                onClick={onToggleSidebar}
              >
                <Sliders />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Toggle settings</TooltipContent>
          </Tooltip>
        </div>

        {/* Center: pagination */}
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onFirstPage}
            disabled={!isReady || currentPage <= 1}
          >
            <CaretDoubleLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onPrevPage}
            disabled={!isReady || currentPage <= 1}
          >
            <CaretLeft />
          </Button>

          <form
            onSubmit={handlePageSubmit}
            className="flex items-center gap-1.5 px-1"
          >
            <Input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              disabled={!isReady || pageCount === 0}
              className="w-10 text-center font-mono"
            />
            <span className="text-xs text-muted-foreground">
              of {pageCount || "—"}
            </span>
          </form>

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onNextPage}
            disabled={!isReady || currentPage >= pageCount}
          >
            <CaretRight />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onLastPage}
            disabled={!isReady || currentPage >= pageCount}
          >
            <CaretDoubleRight />
          </Button>
        </div>

        {/* Right: autoplay, zoom, capture, fullscreen */}
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={isPlaying ? "secondary" : "ghost"}
                size="icon-sm"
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

          <Separator orientation="vertical" className="mx-1 h-5" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleZoomOut}
                disabled={!isReady}
              >
                <MagnifyingGlassMinus />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Zoom out</TooltipContent>
          </Tooltip>

          <span className="w-9 text-center text-xs font-mono text-muted-foreground">
            {Math.round(zoomRatio * 100)}%
          </span>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleZoomIn}
                disabled={!isReady}
              >
                <MagnifyingGlassPlus />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Zoom in</TooltipContent>
          </Tooltip>

          <Separator orientation="vertical" className="mx-1 h-5" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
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
                size="icon-sm"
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

          <Separator orientation="vertical" className="mx-1 h-5" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleFullscreen}
              >
                <CornersOut />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Fullscreen</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </TooltipProvider>
  );
}
