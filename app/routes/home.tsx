import * as React from "react"
import { motion } from "motion/react"
import { SettingsDialog } from "~/components/viewer/settings-sidebar"
import { ViewerToolbar } from "~/components/viewer/viewer-toolbar"
import { RecordingModal } from "~/components/viewer/recording-modal"
import { Bookshelf } from "~/components/viewer/bookshelf"
import { LargeFileModal } from "~/components/viewer/large-file-modal"
import { DropZone } from "~/components/viewer/drop-zone"
import { Kbd, KbdGroup } from "~/components/ui/kbd"
import { FullScreenDropOverlay } from "~/components/viewer/fullscreen-drop-overlay"
import { DocumentNavigationSheet } from "~/components/viewer/document-navigation-sheet"
import { PdfSearchDialog } from "~/components/viewer/pdf-search-dialog"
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
import { cn } from "~/lib/utils"
import { useHomeViewer } from "~/hooks/viewer/use-home-viewer"
import { EyeIcon, ArrowsOutSimpleIcon, LinkSimpleIcon, ArrowRightIcon, InfoIcon, SunIcon, MoonStarsIcon, GearIcon } from "@phosphor-icons/react"
import { useTheme } from "next-themes"
import { Input } from "~/components/ui/input"
import { Field, FieldError, FieldDescription } from "~/components/ui/field"
import { useDraggableResizable } from "~/hooks/viewer/use-draggable-resizable"
import { OnboardingWizard } from "~/components/viewer/onboarding-wizard"
import { LibrarySettingsModal } from "~/components/viewer/library-settings-modal"
import { setLimitMb } from "~/lib/opfs"

export default function Home() {
  const aiLayout = useDraggableResizable()
  const [largeFileDoc, setLargeFileDoc] = React.useState<{ id: string, name: string, size: number } | null>(null)
  const [urlValue, setUrlValue] = React.useState("")
  const [urlError, setUrlError] = React.useState<string | null>(null)
  const [isUrlFocused, setIsUrlFocused] = React.useState(false)
  const [isSearchOpen, setIsSearchOpen] = React.useState(false)
  const [themeMounted, setThemeMounted] = React.useState(false)
  const [settingsModalOpen, setSettingsModalOpen] = React.useState(false)
  const [usageRefreshKey, setUsageRefreshKey] = React.useState(0)
  const [showOnboarding, setShowOnboarding] = React.useState(false)
  const [onboardingStep, setOnboardingStep] = React.useState(0)
  const { theme, setTheme } = useTheme()

  // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-only flag for hydration-safe theme rendering; not derived state
  React.useEffect(() => { setThemeMounted(true) }, [])

  const toggleTheme = React.useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark")
  }, [theme, setTheme])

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
    gotoPage,
    gotoPageLabel,
    searchDocument,
    clearSearch,
    navigateSearch,
    isSearching,
    searchResultsCount,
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
    userName,
    setUserName,
    onboardingComplete,
    setOnboardingComplete,
  } = useHomeViewer()

  React.useEffect(() => {
    if (!onboardingComplete) {
      const timer = setTimeout(() => setShowOnboarding(true), 2000)
      return () => clearTimeout(timer)
    }
  }, [onboardingComplete])

  const handleOpenRecent = React.useCallback(async (id: string) => {
    const success = await openRecentDocument(id)
    if (!success) {
      const doc = recentFiles.find((d) => d.id === id)
      if (doc) {
        setLargeFileDoc({ id: doc.id, name: doc.name, size: doc.size })
      }
    }
  }, [openRecentDocument, recentFiles])

  React.useEffect(() => {
    if (pdfSource) return
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "o") {
        e.preventDefault()
        const input = document.createElement("input")
        input.type = "file"
        input.accept = "application/pdf,.pdf"
        input.onchange = () => {
          const file = input.files?.[0]
          if (file) openDocument(file)
        }
        input.click()
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [pdfSource, openDocument])

  if (!isLoaded) {
    return <AppLoadingScreen />
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div className="relative flex h-screen w-screen overflow-hidden bg-background font-sans text-foreground antialiased">
        {!pdfSource && (
          <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3">
            {recentFiles.length > 0 && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSettingsModalOpen(true)}
                aria-label="Library settings"
                className="h-11 w-11 rounded-full bg-popover/70 text-popover-foreground shadow-md ring-1 ring-foreground/10 transition-all duration-200 before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 hover:bg-popover"
              >
                <GearIcon className="size-5" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-11 w-11 rounded-full bg-popover/70 text-popover-foreground shadow-md ring-1 ring-foreground/10 transition-all duration-200 before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 hover:bg-popover"
            >
              {themeMounted && (theme === "dark" ? <SunIcon className="size-5" /> : <MoonStarsIcon className="size-5" />)}
            </Button>
          </div>
        )}
        {pdfSource && (
          <SettingsDialog
            open={isSettingsOpen}
            options={options}
            onChange={updateOptions}
            isRTL={isRTL}
            pageCount={pageCount}
            onClose={closeSettings}
          />
        )}

        <div className="relative flex flex-1 flex-col overflow-hidden">
          {pdfSource && (
            <ViewerHeader
              source={pdfSource}
              onCloseDocument={closeDocument}
              onToggleSettings={toggleSettings}
              onSearch={() => setIsSearchOpen((prev) => !prev)}
            />
          )}

          <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-background">
            {pdfSource && (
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

                <PdfSearchDialog
                  open={isSearchOpen}
                  onClose={() => {
                    setIsSearchOpen(false)
                    clearSearch()
                  }}
                  onSearch={searchDocument}
                  onClear={clearSearch}
                  onNavigate={navigateSearch}
                  searching={isSearching}
                  totalHits={searchResultsCount}
                />
              </>
            )}
            {!pdfSource && recentFiles.length > 0 && (
              <Bookshelf
                documents={recentFiles}
                onOpenDocument={handleOpenRecent}
                onDeleteDocument={deleteRecentDocument}
                onFileSelect={openDocument}
                onOpenUrl={openDocument}
                userName={userName}
                usageRefreshKey={usageRefreshKey}
              />
            )}
            {!pdfSource && recentFiles.length === 0 && !onboardingComplete && (
              <div className="flex w-full max-w-sm flex-col items-center gap-10">
                <div className="t-stagger flex flex-col items-center">
                  <div className="h-5 self-start ml-16 -mb-1">
                    {onboardingStep === 2 && (
                      <p className="t-stagger-line t-stagger-line--1 font-heading text-sm text-muted-foreground select-none italic font-medium">
                        {userName ? `Hello ${userName}, Welcome to` : "Hello, Welcome to"}
                      </p>
                    )}
                  </div>
                  <span className="t-stagger-line t-stagger-line--2">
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
                  </span>
                </div>
                <motion.div
                  className="w-full"
                  initial={false}
                  animate={showOnboarding ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                >
                  <OnboardingWizard
                    onComplete={async (name, limitMb) => {
                      await setLimitMb(limitMb)
                      setUserName(name)
                      setOnboardingComplete(true)
                    }}
                    onNameChange={setUserName}
                    onStepChange={setOnboardingStep}
                  />
                </motion.div>
              </div>
            )}
            {!pdfSource && recentFiles.length === 0 && onboardingComplete && (
              <div className="flex w-full max-w-sm flex-col items-center gap-10">
                <div className="t-stagger flex flex-col items-center">
                  <div className="h-5 self-start ml-16 -mb-1">
                    <p className="t-stagger-line t-stagger-line--1 font-heading text-sm text-muted-foreground select-none italic font-medium">
                      Hello {userName}, Welcome to
                    </p>
                  </div>
                  <span className="t-stagger-line t-stagger-line--2">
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
                  </span>
                </div>
                <motion.div
                  className="w-full"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                >
                  <DropZone onFileSelect={openDocument} className={isUrlFocused ? "opacity-40" : undefined} />
                </motion.div>
                <motion.div
                  className="flex w-full flex-col items-center gap-4"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span className="text-xs text-muted-foreground/30 select-none uppercase">or</span>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault()
                      setUrlError(null)
                      const trimmed = urlValue.trim()
                      if (!trimmed) return
                      try {
                        const res = await fetch(trimmed)
                        if (!res.ok) {
                          setUrlError("Server returned an error")
                          return
                        }
                        const contentType = res.headers.get("content-type") ?? ""
                        if (!contentType.includes("pdf") && !contentType.includes("application/octet-stream") && !contentType.includes("binary")) {
                          setUrlError("URL does not point to a PDF")
                          return
                        }
                        const blob = await res.blob()
                        const name = trimmed.split("/").pop()?.split("?")[0] ?? "document.pdf"
                        openDocument(new File([blob], name, { type: "application/pdf" }))
                      } catch {
                        setUrlError("Could not reach this URL")
                      }
                    }}
                    style={{ width: isUrlFocused ? '100%' : '14rem', transition: 'width 200ms ease-out' }}
                  >
                    <Field data-invalid={!!urlError || undefined}>
                      <div className="flex items-center gap-0">
                        <div className="relative flex-1">
                          <LinkSimpleIcon className={cn("pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-4 transition-colors", isUrlFocused ? "text-sidebar-primary" : "text-muted-foreground/30")} />
                          <Input
                            type="url"
                            value={urlValue}
                            aria-invalid={!!urlError || undefined}
                            onChange={(e) => { setUrlValue(e.target.value); setUrlError(null) }}
                            onFocus={() => setIsUrlFocused(true)}
                            onBlur={() => setIsUrlFocused(false)}
                            placeholder="Paste a PDF link"
                            className="pl-8"
                          />
                        </div>
                        <Button type="submit" variant="outline" size="icon" disabled={!urlValue.trim()} className="-ml-px border-l-0">
                          <ArrowRightIcon />
                        </Button>
                      </div>
                      <FieldDescription>e.g. https://example.com/document.pdf</FieldDescription>
                      {urlError && <FieldError>{urlError}</FieldError>}
                    </Field>
                  </form>
                </motion.div>
                <motion.p
                  className="text-xs flex items-center gap-1.5 italic text-muted-foreground/50"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
                >
                  <InfoIcon />
                  <span>Click</span>
                  <KbdGroup>
                    <Kbd className="not-italic cursor-pointer">Ctrl</Kbd>
                    <span className="text-muted-foreground not-italic">+</span>
                    <Kbd className="not-italic cursor-pointer">O</Kbd>
                  </KbdGroup>
                  <span> to open a file</span>
                </motion.p>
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
          chat.steps[chat.currentStepIndex]?.page === currentPage ||
          chat.isPageTurning ||
          (options.pageMode !== "single" && Math.abs((chat.steps[chat.currentStepIndex]?.page ?? 0) - currentPage) <= 1)
        ) && (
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
          documentId={largeFileDoc?.id ?? ""}
          documentName={largeFileDoc?.name ?? ""}
          expectedSize={largeFileDoc?.size ?? 0}
          onClose={() => setLargeFileDoc(null)}
          onFileSelect={openDocument}
        />

        <LibrarySettingsModal
          open={settingsModalOpen}
          onOpenChange={setSettingsModalOpen}
          userName={userName}
          onUserNameChange={setUserName}
          onSaved={() => setUsageRefreshKey((k) => k + 1)}
        />
      </div>
    </TooltipProvider>
  )
}
