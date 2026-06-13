import * as React from "react"
import { SettingsSidebar } from "~/components/viewer/settings-sidebar"
import { ViewerToolbar } from "~/components/viewer/viewer-toolbar"
import { RecordingModal } from "~/components/viewer/recording-modal"
import { Bookshelf } from "~/components/viewer/bookshelf"
import { LargeFileModal } from "~/components/viewer/large-file-modal"
import { DropZone } from "~/components/viewer/drop-zone"
import { FullScreenDropOverlay } from "~/components/viewer/fullscreen-drop-overlay"
import { DocumentNavigationSheet } from "~/components/viewer/document-navigation-sheet"
import { AIAssistantContainer } from "~/components/viewer/ai/ai-assistant-container"
import { FloatingStepper } from "~/components/viewer/ai/floating-stepper"
import { PageTurnControls } from "~/components/viewer/page-turn-controls"
import { ViewerHeader } from "~/components/viewer/viewer-header"
import {
  AppLoadingScreen,
  ViewerLoadingOverlay,
} from "~/components/viewer/viewer-loading-state"
import { TooltipProvider } from "~/components/ui/tooltip"
import { Button } from "~/components/ui/button"
import { useHomeViewer } from "~/hooks/viewer/use-home-viewer"
import { EyeIcon, ArrowsOutSimpleIcon } from "@phosphor-icons/react"
import { useDraggableResizable } from "~/hooks/viewer/use-draggable-resizable"

export default function Home() {
  const aiLayout = useDraggableResizable()
  const [largeFileDoc, setLargeFileDoc] = React.useState<{id: string, name: string, size: number} | null>(null)
  
  const {
    isLoaded,
    pdfSource,
    options,
    isSettingsOpen,
    updateOptions,
    toggleSettings,
    openDocument,
    closeDocument,
    closeSettings,
    containerRef,
    isAiOpen,
    toggleAi,
    closeAi,
    setHighlight,
    isToolbarHidden,
    showToolbar,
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
    chat,
    recentFiles,
    deleteRecentDocument,
    openRecentDocument,
    libraryFolderHandle,
    setupLibraryFolder,
  } = useHomeViewer()

  const handleOpenRecent = React.useCallback(async (id: string) => {
    const success = await openRecentDocument(id)
    if (!success) {
      const doc = recentFiles.find((d) => d.id === id)
      if (doc) {
        setLargeFileDoc({ id: doc.id, name: doc.name, size: doc.size })
      }
    }
  }, [openRecentDocument, recentFiles])

  if (!isLoaded) {
    return <AppLoadingScreen />
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-screen w-screen overflow-hidden bg-background font-sans text-foreground antialiased">
        <SettingsSidebar
          open={isSettingsOpen}
          options={options}
          onChange={updateOptions}
          isRTL={isRTL}
          pageCount={pageCount}
          onForceRedraw={forceRedraw}
          onClose={closeSettings}
        />

        <div className="relative flex flex-1 flex-col overflow-hidden">
          <ViewerHeader
            source={pdfSource}
            onCloseDocument={closeDocument}
            onToggleSettings={toggleSettings}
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
                    className="absolute right-4 bottom-3 z-20 h-10 w-10 rounded-none bg-popover/70 text-popover-foreground shadow-md ring-1 ring-foreground/10 transition-all duration-200 before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 hover:bg-popover"
                    onClick={showToolbar}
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
                    isAiOpen={isAiOpen}
                    onToggleAi={toggleAi}
                  />
                )}
              </>
            ) : recentFiles.length > 0 ? (
              <Bookshelf 
                documents={recentFiles}
                onOpenDocument={handleOpenRecent}
                onDeleteDocument={deleteRecentDocument}
                onFileSelect={openDocument}
                libraryFolderActive={!!libraryFolderHandle}
                onSetupFolder={setupLibraryFolder}
              />
            ) : (
              <div className="flex w-full max-w-sm flex-col items-center gap-8">
                <img
                  src="/icons/wordmark-light.svg"
                  alt="Stratum"
                  className="h-12 w-auto dark:hidden"
                />
                <img
                  src="/icons/wordmark-dark.svg"
                  alt="Stratum"
                  className="hidden h-12 w-auto dark:block"
                />
                <DropZone onFileSelect={openDocument} />
              </div>
            )}
          </div>
        </div>

        {pdfDocument && isAiOpen && aiLayout.initialized && chat.steps.length === 0 && (
          <div
            style={{
              position: "absolute",
              left: aiLayout.position.x,
              top: aiLayout.position.y,
              width: aiLayout.size.width,
              height: aiLayout.size.height,
            }}
            className="z-30 flex flex-col border border-border bg-popover/85 backdrop-blur-xs shadow-2xl pointer-events-auto select-none overflow-hidden"
          >
            {/* Edge Resizers */}
            <button
              type="button"
              className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize z-40 hover:bg-foreground/10 transition-colors focus-visible:outline-none"
              onMouseDown={aiLayout.handleResizeStart("r")}
              onTouchStart={aiLayout.handleResizeStart("r")}
              aria-label="Resize horizontally"
            />
            <button
              type="button"
              className="absolute left-0 right-0 bottom-0 h-1 cursor-row-resize z-40 hover:bg-foreground/10 transition-colors focus-visible:outline-none"
              onMouseDown={aiLayout.handleResizeStart("b")}
              onTouchStart={aiLayout.handleResizeStart("b")}
              aria-label="Resize vertically"
            />
            <button
              type="button"
              className="absolute right-0 bottom-0 w-4 h-4 cursor-se-resize z-45 flex items-end justify-end p-0.5 text-muted-foreground opacity-50 focus-visible:outline-none"
              onMouseDown={aiLayout.handleResizeStart("se")}
              onTouchStart={aiLayout.handleResizeStart("se")}
              aria-label="Resize diagonally"
            >
              <ArrowsOutSimpleIcon className="h-3 w-3 rotate-90 sr-only" />
            </button>
            <AIAssistantContainer
              chat={chat}
              pdfDocument={pdfDocument}
              currentPage={currentPage}
              pageCount={pageCount}
              outline={outline}
              onPageSelect={gotoPage}
              onHighlightChange={setHighlight}
              isOpen={isAiOpen}
              onClose={closeAi}
              onDragStart={aiLayout.handleDragStart}
              onTouchStart={aiLayout.handleDragStart}
            />
          </div>
        )}

        {pdfSource && chat.steps.length > 0 && (
          <FloatingStepper
            steps={chat.steps}
            currentStepIndex={chat.currentStepIndex}
            isAutoplayActive={chat.isAutoplayActive}
            autoplayProgress={chat.autoplayProgress}
            onNextStep={chat.nextStep}
            onPrevStep={chat.prevStep}
            onToggleAutoplay={chat.toggleAutoplay}
            onExitStepper={chat.exitStepper}
            isSpeakingLoading={chat.isSpeakingLoading}
            speakingText={chat.speakingText}
            speakingCharIndex={chat.speakingCharIndex}
            coords={chat.highlightCoords}
          />
        )}

        <FullScreenDropOverlay onFileSelect={openDocument} />

        <RecordingModal
          status={recordingStatus}
          videoUrl={recordedVideoUrl}
          onClose={resetRecording}
        />

        <LargeFileModal
          isOpen={largeFileDoc !== null}
          documentId={largeFileDoc?.id || ""}
          documentName={largeFileDoc?.name || ""}
          expectedSize={largeFileDoc?.size || 0}
          onClose={() => setLargeFileDoc(null)}
          onFileSelect={openDocument}
        />
      </div>
    </TooltipProvider>
  )
}
