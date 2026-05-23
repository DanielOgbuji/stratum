import * as React from "react";
import {
  useStratumViewer,
  DEFAULT_VIEWER_OPTIONS,
} from "~/hooks/use-stratum-viewer";
import type { ViewerOptions } from "~/hooks/use-stratum-viewer";
import { SettingsSidebar } from "~/components/viewer/settings-sidebar";
import { ViewerToolbar } from "~/components/viewer/viewer-toolbar";
import { RecordingModal } from "~/components/viewer/recording-modal";
import { DropZone, FullScreenDropOverlay } from "~/components/viewer/drop-zone";
import { db } from "~/lib/db";
import { cn } from "~/lib/utils";
import { Button } from "~/components/ui/button";
import { Spinner } from "~/components/ui/spinner";
import { CaretLeftIcon, CaretRightIcon, GearIcon, SunIcon, MoonIcon } from "@phosphor-icons/react";
import { useTheme } from "next-themes";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "~/components/ui/tooltip";

export default function Home() {
  const [pdfSource, setPdfSource] = React.useState<File | string | null>(null);
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const toggleTheme = React.useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);
  const [options, setOptions] =
    React.useState<ViewerOptions>(DEFAULT_VIEWER_OPTIONS);
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);
  const [dbLoaded, setDbLoaded] = React.useState(false);

  const containerRef = React.useRef<HTMLDivElement | null>(null);

  // Restore configurations from Dexie DB on mount
  React.useEffect(() => {
    db.config
      .toArray()
      .then((configs) => {
        const restoredOptions: Partial<ViewerOptions> = {};
        let restoredFile: File | null = null;
        configs.forEach((item) => {
          if (item.key === "settings_active") {
            setIsSidebarOpen(item.value === true || item.value === "true");
          } else if (item.key === "last_file" && item.value instanceof Blob) {
            restoredFile = item.value as File;
          } else {
            const key = item.key as keyof ViewerOptions;
            restoredOptions[key] = item.value as never;
          }
        });
        setOptions((prev) => ({ ...prev, ...restoredOptions }));
        if (restoredFile) {
          setPdfSource(restoredFile);
        }
        setDbLoaded(true);
      })
      .catch((err: Error) => {
        console.error("Dexie database restore failed:", err);
        setDbLoaded(true);
      });
  }, []);

  const handleOptionChange = React.useCallback(
    (newOpts: Partial<ViewerOptions>) => {
      setOptions((prev) => {
        const updated = { ...prev, ...newOpts };
        Object.entries(newOpts).forEach(([key, value]) => {
          db.config.put({ key, value }).catch((err: Error) => {
            console.error(`Failed to save config key ${key} to DB:`, err);
          });
        });
        return updated;
      });
    },
    []
  );

  const handleToggleSidebar = React.useCallback(() => {
    setIsSidebarOpen((prev) => {
      const nextState = !prev;
      db.config
        .put({ key: "settings_active", value: nextState })
        .catch((err: Error) => {
          console.error("Failed to save sidebar state to DB:", err);
        });
      return nextState;
    });
  }, []);

  const handleFileSelect = React.useCallback((file: File) => {
    setPdfSource(file);
    db.config.put({ key: "last_file", value: file }).catch((err: Error) => {
      console.error("Failed to save last file to DB:", err);
    });
  }, []);

  const handleCloseDocument = React.useCallback(() => {
    setPdfSource(null);
    db.config.delete("last_file").catch((err: Error) => {
      console.error("Failed to delete last file from DB:", err);
    });
  }, []);

  const {
    isReady,
    currentPage,
    pageCount,
    isRTL,
    zoomValue,
    canZoomIn,
    canZoomOut,
    loading,
    recordingStatus,
    recordedVideoUrl,
    takeScreenshot,
    startRecording,
    resetRecording,
    forceRedraw,
    gotoPage,
    nextPage,
    prevPage,
    firstPage,
    lastPage,
    zoomIn,
    zoomOut,
  } = useStratumViewer(containerRef, pdfSource, options);

  if (!dbLoaded) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Spinner className="size-10 text-muted-foreground" />
          <span className="font-heading text-xl text-muted-foreground">
            Loading engine…
          </span>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground font-sans antialiased">
      {/* Settings sidebar */}
      {isSidebarOpen && (
        <SettingsSidebar
          options={options}
          onChange={handleOptionChange}
          isRTL={isRTL}
          pageCount={pageCount}
          onForceRedraw={forceRedraw}
          onClose={handleToggleSidebar}
        />
      )}

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden relative">
        {/* Header */}
        <header
          className={cn(
            "flex h-12 items-center justify-between px-2.5 select-none transition-colors duration-200",
            pdfSource
              ? "border-b border-border bg-card text-card-foreground"
              : "border-b border-transparent bg-background text-foreground px-8 h-16"
          )}
        >
          <div className="flex items-center gap-2">
            {pdfSource ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCloseDocument}
              >
                <CaretLeftIcon data-icon="inline-start" />
                Back
              </Button>
            ) : (
              <span className="font-heading text-lg">Stratum</span>
            )}
          </div>

          {pdfSource && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="text-xs text-muted-foreground truncate max-w-64 cursor-help">
                  {typeof pdfSource === "string"
                    ? pdfSource
                    : pdfSource.name}
                </span>
              </TooltipTrigger>
              <TooltipContent className="rounded-none">
                {typeof pdfSource === "string" ? pdfSource : pdfSource.name}
              </TooltipContent>
            </Tooltip>
          )}

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={toggleTheme}
              aria-label="Toggle theme"
            >
              {mounted && theme === "dark" ? (
                <SunIcon />
              ) : (
                <MoonIcon />
              )}
            </Button>

            {pdfSource && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleToggleSidebar}
                aria-label="Settings"
              >
                <GearIcon />
              </Button>
            )}
          </div>
        </header>

        {/* Canvas / Landing */}
        <div className="flex-1 relative flex items-center justify-center bg-background overflow-hidden">
          {pdfSource ? (
            <>
              <div ref={containerRef} className="w-full h-full" />

              {/* Custom navigation chevrons */}
              {isReady && pageCount > 1 && zoomValue <= 1 && (
                <>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={prevPage}
                    className={cn(
                      "absolute left-6 top-1/2 -translate-y-1/2 z-10 cursor-pointer select-none text-foreground/50 hover:text-foreground transition-colors duration-200 focus-visible:outline-hidden",
                      currentPage <= 1 && "pointer-events-none opacity-20"
                    )}
                    aria-label="Previous Page"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        prevPage();
                      }
                    }}
                  >
                    <CaretLeftIcon className="size-16 filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]" />
                  </div>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={nextPage}
                    className={cn(
                      "absolute right-6 top-1/2 -translate-y-1/2 z-10 cursor-pointer select-none text-foreground/50 hover:text-foreground transition-colors duration-200 focus-visible:outline-hidden",
                      currentPage >= pageCount && "pointer-events-none opacity-20"
                    )}
                    aria-label="Next Page"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        nextPage();
                      }
                    }}
                  >
                    <CaretRightIcon className="size-16 filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]" />
                  </div>
                </>
              )}

              {loading && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-xs">
                  <div className="flex flex-col items-center gap-4">
                    <Spinner className="size-10 text-muted-foreground" />
                    <span className="font-heading text-xl text-muted-foreground">
                      Processing document…
                    </span>
                  </div>
                </div>
              )}

              <ViewerToolbar
                currentPage={currentPage}
                pageCount={pageCount}
                onPageChange={gotoPage}
                onPrevPage={prevPage}
                onNextPage={nextPage}
                onFirstPage={firstPage}
                onLastPage={lastPage}
                onZoomIn={zoomIn}
                onZoomOut={zoomOut}
                zoomValue={zoomValue}
                canZoomIn={canZoomIn}
                canZoomOut={canZoomOut}
                onTakeScreenshot={takeScreenshot}
                onStartRecording={startRecording}
                recordingStatus={recordingStatus}
                isReady={isReady}
              />
            </>
          ) : (
            <DropZone onFileSelect={handleFileSelect} />
          )}
        </div>
      </div>

      {/* Full-screen drop overlay */}
      <FullScreenDropOverlay onFileSelect={handleFileSelect} />

      {/* Recording modal */}
      <RecordingModal
        status={recordingStatus}
        videoUrl={recordedVideoUrl}
        onClose={resetRecording}
      />
    </div>
    </TooltipProvider>
  );
}
