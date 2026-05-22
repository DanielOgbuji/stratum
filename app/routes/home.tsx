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
import { Button } from "~/components/ui/button";
import { Spinner } from "~/components/ui/spinner";
import { ArrowLeft, Gear } from "@phosphor-icons/react";
import { Badge } from "~/components/ui/badge";

export default function Home() {
  const [pdfSource, setPdfSource] = React.useState<File | string | null>(null);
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
        configs.forEach((item) => {
          if (item.key === "settings_active") {
            setIsSidebarOpen(item.value === true || item.value === "true");
          } else {
            const key = item.key as keyof ViewerOptions;
            restoredOptions[key] = item.value as never;
          }
        });
        setOptions((prev) => ({ ...prev, ...restoredOptions }));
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
  }, []);

  const handleCloseDocument = React.useCallback(() => {
    setPdfSource(null);
  }, []);

  const {
    app,
    isReady,
    currentPage,
    pageCount,
    loading,
    recordingStatus,
    recordedVideoUrl,
    takeScreenshot,
    startRecording,
    resetRecording,
    gotoPage,
    nextPage,
    prevPage,
    firstPage,
    lastPage,
  } = useStratumViewer(containerRef, pdfSource, options);

  if (!dbLoaded) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Spinner className="size-5" />
          <span className="text-xs text-muted-foreground">
            Loading engine…
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground font-sans antialiased">
      {/* Settings sidebar */}
      {isSidebarOpen && (
        <SettingsSidebar
          options={options}
          onChange={handleOptionChange}
          app={app}
          onClose={handleToggleSidebar}
        />
      )}

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden relative">
        {/* Header */}
        <header className="flex h-11 items-center justify-between border-b border-border bg-card px-4 text-card-foreground select-none">
          <div className="flex items-center gap-2">
            {pdfSource ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCloseDocument}
              >
                <ArrowLeft data-icon="inline-start" />
                Close
              </Button>
            ) : (
              <span className="font-heading text-sm">Stratum</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {pdfSource && (
              <Badge variant="secondary" className="font-mono text-[10px]">
                {typeof pdfSource === "string"
                  ? pdfSource
                  : pdfSource.name}
              </Badge>
            )}

            {pdfSource && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleToggleSidebar}
              >
                <Gear />
              </Button>
            )}
          </div>
        </header>

        {/* Canvas / Landing */}
        <div className="flex-1 relative flex items-center justify-center bg-background overflow-hidden">
          {pdfSource ? (
            <>
              <div ref={containerRef} className="w-full h-full" />

              {loading && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-xs">
                  <div className="flex flex-col items-center gap-2">
                    <Spinner className="size-5" />
                    <span className="text-xs text-muted-foreground">
                      Processing document…
                    </span>
                  </div>
                </div>
              )}
            </>
          ) : (
            <DropZone onFileSelect={handleFileSelect} />
          )}
        </div>

        {/* Toolbar */}
        {pdfSource && (
          <ViewerToolbar
            currentPage={currentPage}
            pageCount={pageCount}
            onPageChange={gotoPage}
            onPrevPage={prevPage}
            onNextPage={nextPage}
            onFirstPage={firstPage}
            onLastPage={lastPage}
            zoomRatio={options.zoomRatio}
            onZoomChange={(zoom) => handleOptionChange({ zoomRatio: zoom })}
            onTakeScreenshot={takeScreenshot}
            onStartRecording={startRecording}
            isSidebarOpen={isSidebarOpen}
            onToggleSidebar={handleToggleSidebar}
            recordingStatus={recordingStatus}
            isReady={isReady}
          />
        )}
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
  );
}

