import * as React from "react";
import {
  useStratumViewer,
  DEFAULT_VIEWER_OPTIONS,
} from "~/hooks/use-stratum-viewer";
import type { ViewerOptions, ResolvedOutlineItem } from "~/hooks/use-stratum-viewer";
import { SettingsSidebar } from "~/components/viewer/settings-sidebar";
import { ViewerToolbar } from "~/components/viewer/viewer-toolbar";
import { RecordingModal } from "~/components/viewer/recording-modal";
import { DropZone, FullScreenDropOverlay } from "~/components/viewer/drop-zone";
import { db } from "~/lib/db";
import { cn } from "~/lib/utils";
import { Button } from "~/components/ui/button";
import { Spinner } from "~/components/ui/spinner";
import { CaretLeftIcon, CaretRightIcon, CaretDownIcon, GearIcon, SunIcon, MoonIcon, ListIcon, XIcon } from "@phosphor-icons/react";
import { useTheme } from "next-themes";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "~/components/ui/tooltip";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from "~/components/ui/sheet";
import { ScrollArea } from "~/components/ui/scroll-area";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "~/components/ui/tabs";
import { PDFPageThumbnail } from "~/components/viewer/pdf-page-thumbnail";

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
  const [isTOCPanelOpen, setIsTOCPanelOpen] = React.useState(false);
  const [expandedItems, setExpandedItems] = React.useState<Set<string>>(new Set());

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
    outline,
    pdfDocument,
    forceRedraw,
    gotoPage,
    nextPage,
    prevPage,
    firstPage,
    lastPage,
    zoomIn,
    zoomOut,
  } = useStratumViewer(containerRef, pdfSource, options);

  const toggleItemExpanded = (itemKey: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(itemKey)) {
        next.delete(itemKey);
      } else {
        next.add(itemKey);
      }
      return next;
    });
  };

  const renderOutlineItems = (
    items: ResolvedOutlineItem[],
    depth = 0,
    parentKey = ""
  ): React.ReactNode => {
    return items.map((item, index) => {
      const itemKey = parentKey ? `${parentKey}-${index}` : `${index}`;
      const hasChildren = item.items && item.items.length > 0;
      const isExpanded = expandedItems.has(itemKey);

      return (
        <React.Fragment key={itemKey}>
          <div
            className={cn(
              "w-full flex items-center hover:bg-foreground/5 transition-colors duration-150 rounded-none border border-transparent focus-within:border-border text-xs font-heading",
              currentPage === item.pageNumber && "bg-foreground/10 font-semibold",
              `toc-depth-${Math.min(depth, 5)}`
            )}
          >
            {/* Chevron toggle button for items with children */}
            {hasChildren && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => toggleItemExpanded(itemKey, e)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggleItemExpanded(itemKey, e as unknown as React.MouseEvent);
                  }
                }}
                className="p-1 mr-1.5 text-muted-foreground hover:text-foreground transition-colors duration-150 shrink-0 cursor-pointer focus-visible:outline-hidden"
                aria-label={isExpanded ? "Collapse" : "Expand"}
              >
                {isExpanded ? (
                  <CaretDownIcon className="size-3.5" />
                ) : (
                  <CaretRightIcon className="size-3.5" />
                )}
              </span>
            )}

            {/* Clickable title link */}
            <button
              onClick={() => {
                if (typeof item.pageNumber === "number") {
                  gotoPage(item.pageNumber);
                  setIsTOCPanelOpen(false);
                } else if (hasChildren) {
                  setExpandedItems((prev) => {
                    const next = new Set(prev);
                    if (next.has(itemKey)) {
                      next.delete(itemKey);
                    } else {
                      next.add(itemKey);
                    }
                    return next;
                  });
                }
              }}
              disabled={typeof item.pageNumber !== "number" && !hasChildren}
              className={cn(
                "flex-1 text-left py-1.5 pr-3 outline-hidden flex items-center justify-between min-w-0",
                typeof item.pageNumber !== "number" && !hasChildren
                  ? "cursor-default text-muted-foreground"
                  : "cursor-pointer text-foreground"
              )}
            >
              <span className="truncate pr-2">{item.title}</span>
              {typeof item.pageNumber === "number" && (
                <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                  P. {item.pageNumber}
                </span>
              )}
            </button>
          </div>

          {/* Sub-items list */}
          {hasChildren && isExpanded && (
            <div className="flex flex-col">
              {renderOutlineItems(item.items, depth + 1, itemKey)}
            </div>
          )}
        </React.Fragment>
      );
    });
  };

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

              {isReady && pageCount > 0 && (
                <div className="absolute left-4 bottom-3 z-20">
                  <Sheet open={isTOCPanelOpen} onOpenChange={setIsTOCPanelOpen}>
                    <SheetTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="w-12 h-12 relative bg-popover/70 hover:bg-foreground/10 text-popover-foreground rounded-none shadow-md ring-1 ring-foreground/10 before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 transition-all duration-200"
                        aria-label="Outline and Previews"
                      >
                        <ListIcon className="size-5" />
                      </Button>
                    </SheetTrigger>
                    <SheetContent
                      side="left"
                      showCloseButton={false}
                      className="w-80 sm:max-w-sm p-0 border-r border-border bg-popover/95 backdrop-blur-md rounded-none shadow-2xl flex flex-col"
                    >
                      <Tabs
                        defaultValue={outline && outline.length > 0 ? "contents" : "thumbnails"}
                        className="flex-1 flex flex-col h-full gap-0"
                      >
                        <SheetHeader className="border-b border-border bg-card p-3 flex flex-row items-center gap-3">
                          {outline && outline.length > 0 ? (
                            <>
                              <TabsList className="flex-1 h-9 rounded-none grid grid-cols-2 bg-muted p-1">
                                <TabsTrigger value="contents" className="text-xs font-semibold rounded-none">
                                  Contents
                                </TabsTrigger>
                                <TabsTrigger value="thumbnails" className="text-xs font-semibold rounded-none">
                                  Thumbnails
                                </TabsTrigger>
                              </TabsList>
                              <SheetClose asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-9 w-9 shrink-0 rounded-none bg-muted hover:bg-foreground/10 text-muted-foreground hover:text-foreground border border-transparent focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-offset-2"
                                  aria-label="Close panel"
                                >
                                  <XIcon className="size-4" />
                                </Button>
                              </SheetClose>
                            </>
                          ) : (
                            <div className="flex w-full items-center justify-between gap-2 h-9">
                              <SheetTitle className="font-heading font-semibold text-xs tracking-wider uppercase text-foreground select-none">
                                Thumbnails
                              </SheetTitle>
                              <SheetClose asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-9 w-9 shrink-0 rounded-none bg-muted hover:bg-foreground/10 text-muted-foreground hover:text-foreground border border-transparent focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-offset-2"
                                  aria-label="Close panel"
                                >
                                  <XIcon className="size-4" />
                                </Button>
                              </SheetClose>
                            </div>
                          )}
                        </SheetHeader>

                        <TabsContent value="contents" className="flex-1 min-h-0 flex flex-col">
                          <ScrollArea className="flex-1 min-h-0">
                            <div className="p-3 flex flex-col gap-1">
                              {outline && outline.length > 0 ? (
                                renderOutlineItems(outline)
                              ) : (
                                <div className="text-xs text-muted-foreground p-4 text-center">
                                  No table of contents available
                                </div>
                              )}
                            </div>
                          </ScrollArea>
                        </TabsContent>

                        <TabsContent value="thumbnails" className="flex-1 min-h-0 flex flex-col">
                          <ScrollArea className="flex-1 min-h-0">
                            <div className="p-3 grid grid-cols-2 gap-3">
                              {Array.from({ length: pageCount }, (_, i) => i + 1).map((pageNum) => (
                                <PDFPageThumbnail
                                  key={pageNum}
                                  pdfDocument={pdfDocument}
                                  pageNumber={pageNum}
                                  isActive={currentPage === pageNum}
                                  onClick={() => {
                                    gotoPage(pageNum);
                                    setIsTOCPanelOpen(false);
                                  }}
                                />
                              ))}
                            </div>
                          </ScrollArea>
                        </TabsContent>
                      </Tabs>
                    </SheetContent>
                  </Sheet>
                </div>
              )}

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
