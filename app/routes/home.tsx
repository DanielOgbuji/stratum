import * as React from "react"
import { SettingsSidebar } from "~/components/viewer/settings-sidebar"
import { ViewerToolbar } from "~/components/viewer/viewer-toolbar"
import { RecordingModal } from "~/components/viewer/recording-modal"
import { DropZone } from "~/components/viewer/drop-zone"
import { FullScreenDropOverlay } from "~/components/viewer/fullscreen-drop-overlay"
import { DocumentNavigationSheet } from "~/components/viewer/document-navigation-sheet"
import { AIAssistantContainer } from "~/components/viewer/ai/ai-assistant-container"
import { PageTurnControls } from "~/components/viewer/page-turn-controls"
import { ViewerHeader } from "~/components/viewer/viewer-header"
import {
  AppLoadingScreen,
  ViewerLoadingOverlay,
} from "~/components/viewer/viewer-loading-state"
import { TooltipProvider } from "~/components/ui/tooltip"
import { Button } from "~/components/ui/button"
import { useStratumViewer } from "~/hooks/use-stratum-viewer"
import { useViewerSession } from "~/hooks/use-viewer-session"
import { EyeIcon } from "@phosphor-icons/react"

export default function Home() {
  const {
    isLoaded,
    pdfSource,
    options,
    isSettingsOpen,
    updateOptions,
    setSettingsOpen,
    toggleSettings,
    openDocument,
    closeDocument,
  } = useViewerSession()
  const containerRef = React.useRef<HTMLDivElement | null>(null)

  const [highlight, setHighlight] = React.useState<{ text: string; page: number } | null>(null)
  const [isAiOpen, setIsAiOpen] = React.useState(false)

  const {
    isReady,
    currentPage,
    currentPageLabel,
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
    gotoPageLabel,
    nextPage,
    prevPage,
    firstPage,
    lastPage,
    zoomIn,
    zoomOut,
  } = useStratumViewer(containerRef, pdfSource, options, highlight)

  const lastPositionRef = React.useRef<"top" | "bottom">("bottom")

  React.useEffect(() => {
    if (options.controlsPosition === "top" || options.controlsPosition === "bottom") {
      lastPositionRef.current = options.controlsPosition
    }
  }, [options.controlsPosition])

  // Recalculate book placement and dimensions when sidebar layout changes (wait for the 500ms transition to finish)
  React.useEffect(() => {
    const timer = setTimeout(() => {
      forceRedraw()
    }, 550)
    return () => clearTimeout(timer)
  }, [isSettingsOpen, isAiOpen, forceRedraw])

  if (!isLoaded) {
    return <AppLoadingScreen />
  }

  const isToolbarHidden = options.controlsPosition === "hidden"

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-screen w-screen overflow-hidden bg-background font-sans text-foreground antialiased">
        {isSettingsOpen && (
          <SettingsSidebar
            options={options}
            onChange={updateOptions}
            isRTL={isRTL}
            pageCount={pageCount}
            onForceRedraw={forceRedraw}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        <div className="relative flex flex-1 flex-col overflow-hidden">
          <ViewerHeader
            source={pdfSource}
            onCloseDocument={closeDocument}
            onToggleSettings={toggleSettings}
            onToggleAi={() => setIsAiOpen(!isAiOpen)}
            isAiOpen={isAiOpen}
          />

          <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-background">
            {pdfSource ? (
              <>
                <div ref={containerRef} className="h-full w-full" />

                <DocumentNavigationSheet
                  isReady={isReady}
                  pageCount={pageCount}
                  currentPage={currentPage}
                  outline={outline}
                  pdfDocument={pdfDocument}
                  onPageSelect={gotoPage}
                />

                <PageTurnControls
                  isReady={isReady}
                  pageCount={pageCount}
                  currentPage={currentPage}
                  zoomValue={zoomValue}
                  onPrevPage={prevPage}
                  onNextPage={nextPage}
                />

                {loading && <ViewerLoadingOverlay />}

                {/* Toolbar — hidden → floating restore button */}
                {isToolbarHidden ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute bottom-3 right-4 z-20 h-10 w-10 rounded-none bg-popover/70 text-popover-foreground shadow-md ring-1 ring-foreground/10 transition-all duration-200 before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 hover:bg-popover"
                    onClick={() => updateOptions({ controlsPosition: lastPositionRef.current })}
                    aria-label="Show toolbar"
                  >
                    <EyeIcon />
                  </Button>
                ) : (
                  <ViewerToolbar
                    currentPage={currentPage}
                    currentPageLabel={currentPageLabel}
                    pageCount={pageCount}
                    onPageChange={gotoPage}
                    onPageLabelChange={gotoPageLabel}
                    onPrevPage={prevPage}
                    onNextPage={nextPage}
                    onFirstPage={firstPage}
                    onLastPage={lastPage}
                    onZoomIn={zoomIn}
                    onZoomOut={zoomOut}
                    canZoomIn={canZoomIn}
                    canZoomOut={canZoomOut}
                    onTakeScreenshot={takeScreenshot}
                    onStartRecording={startRecording}
                    recordingStatus={recordingStatus}
                    isReady={isReady}
                    soundEnabled={options.enableSound}
                    onToggleSound={() =>
                      updateOptions({ enableSound: !options.enableSound })
                    }
                    controlsPosition={options.controlsPosition}
                    onPositionChange={(pos) =>
                      updateOptions({ controlsPosition: pos })
                    }
                  />
                )}
              </>
            ) : (
              <DropZone onFileSelect={openDocument} />
            )}
          </div>
        </div>

        {pdfDocument && (
          <AIAssistantContainer
            pdfDocument={pdfDocument}
            currentPage={currentPage}
            pageCount={pageCount}
            outline={outline}
            onPageSelect={gotoPage}
            isToolbarHidden={isToolbarHidden}
            onHighlightChange={setHighlight}
            isOpen={isAiOpen}
            onClose={() => setIsAiOpen(false)}
          />
        )}

        <FullScreenDropOverlay onFileSelect={openDocument} />

        <RecordingModal
          status={recordingStatus}
          videoUrl={recordedVideoUrl}
          onClose={resetRecording}
        />
      </div>
    </TooltipProvider>
  )
}
