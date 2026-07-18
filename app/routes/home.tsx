import * as React from "react"
import { SettingsDialog } from "~/components/viewer/settings-sidebar"
import { ViewerToolbar } from "~/components/viewer/viewer-toolbar"
import { RecordingModal } from "~/components/viewer/recording-modal"

import { LargeFileModal } from "~/components/viewer/large-file-modal"
import { FullScreenDropOverlay } from "~/components/viewer/fullscreen-drop-overlay"
import { DocumentNavigationSheet } from "~/components/viewer/document-navigation-sheet"
import { PdfSearchDialog } from "~/components/viewer/pdf-search-dialog"
import { TextSelectionToolbar } from "~/components/viewer/text-selection-toolbar"
import { LandingPages } from "~/components/viewer/landing-pages"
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
import type {
  PDFDocumentProxy,
  RecordingStatus,
  ResolvedOutlineItem,
  ViewerOptions,
} from "~/hooks/use-stratum-viewer"
import type { HighlightRequest } from "~/hooks/viewer/engine/pdf-highlight"
import type { DocumentMetadata } from "~/lib/db"
import { cn } from "~/lib/utils"
import { EyeIcon, SunIcon, MoonStarsIcon, GearIcon } from "@phosphor-icons/react"
import { useTheme } from "next-themes"
import { useDraggableResizable } from "~/hooks/viewer/use-draggable-resizable"


import { AiFloatingPanel } from "~/components/viewer/ai-floating-panel"

const unsubscribeNoop = () => undefined
const subscribeNoop = () => unsubscribeNoop
const getSnapshotTrue = () => true
const getServerSnapshotFalse = () => false

// ── Hooks ────────────────────────────────────────────────────────

function useOnboardingTimer(
  onboardingComplete: boolean,
  setShowOnboarding: React.Dispatch<React.SetStateAction<boolean>>,
) {
  React.useEffect(() => {
    if (!onboardingComplete) {
      const timer = setTimeout(() => setShowOnboarding(true), 2000)
      return () => clearTimeout(timer)
    }
  }, [onboardingComplete, setShowOnboarding])
}

function useKeyboardOpen(pdfSource: unknown, openDocument: (file: File) => void) {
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
}

// ── Landing toolbar (floating buttons, no document open) ─────────

function LandingToolbar({
  recentFiles,
  toggleSettings,
  toggleTheme,
  themeMounted,
  theme,
}: {
  recentFiles: DocumentMetadata[]
  toggleSettings: () => void
  toggleTheme: () => void
  themeMounted: boolean
  theme: string | undefined
}) {
  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3">
      {recentFiles.length > 0 && (
        <Button
          variant="glass"
          size="icon"
          onClick={toggleSettings}
          aria-label="Library settings"
          className="h-11 w-11 rounded-full"
        >
          <GearIcon className="size-5" />
        </Button>
      )}
      <Button
        variant="glass"
        size="icon"
        onClick={toggleTheme}
        aria-label="Toggle theme"
        className="h-11 w-11 rounded-full"
      >
        {themeMounted &&
          (theme === "dark" ? (
            <SunIcon className="size-5" />
          ) : (
            <MoonStarsIcon className="size-5" />
          ))}
      </Button>
    </div>
  )
}

// ── PDF viewer content (toolbar, nav, search) ────────────────────

interface PdfViewerContentProps {
  containerRef: React.RefObject<HTMLDivElement | null>
  isReady: boolean
  pageCount: number
  currentPage: number
  currentPageLabel: string
  outline: ResolvedOutlineItem[] | null
  pdfDocument: PDFDocumentProxy | null
  zoomValue: number
  canZoomIn: boolean
  canZoomOut: boolean
  loading: boolean
  isToolbarHidden: boolean
  isAiOpen: boolean
  isSelectMode: boolean
  isSearchOpen: boolean
  isSearching: boolean
  searchResultsCount: number
  searchResults: { page: number; hitCount: number; section: string | null }[]
  recordingStatus: RecordingStatus
  options: ViewerOptions
  gotoPage: (page: number) => void
  gotoPageLabel: (label: string) => void
  prevPage: () => void
  nextPage: () => void
  firstPage: () => void
  lastPage: () => void
  zoomIn: () => void
  zoomOut: () => void
  showToolbar: () => void
  takeScreenshot: () => void
  startRecording: () => void
  toggleAi: () => void
  toggleSelectMode: () => void
  updateOptions: (patch: Record<string, unknown>) => void
  setIsSearchOpen: React.Dispatch<React.SetStateAction<boolean>>
  searchDocument: (query: string) => void
  clearSearch: () => void
  navigateSearch: (direction: "next" | "prev") => void
  onAddToChat: (text: string, page: number) => void
}

function PdfViewerContent({
  containerRef,
  isReady,
  pageCount,
  currentPage,
  currentPageLabel,
  outline,
  pdfDocument,
  zoomValue,
  canZoomIn,
  canZoomOut,
  loading,
  isToolbarHidden,
  isAiOpen,
  isSelectMode,
  isSearchOpen,
  isSearching,
  searchResultsCount,
  searchResults,
  recordingStatus,
  options,
  gotoPage,
  gotoPageLabel,
  prevPage,
  nextPage,
  firstPage,
  lastPage,
  zoomIn,
  zoomOut,
  showToolbar,
  takeScreenshot,
  startRecording,
  toggleAi,
  toggleSelectMode,
  updateOptions,
  setIsSearchOpen,
  searchDocument,
  clearSearch,
  navigateSearch,
  onAddToChat,
}: Readonly<PdfViewerContentProps>) {
  React.useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const handler = (e: MouseEvent) => e.preventDefault()
    el.addEventListener("contextmenu", handler)
    return () => el.removeEventListener("contextmenu", handler)
  }, [containerRef])
  return (
    <>
      <div ref={containerRef} className="h-full w-full" />
       <TextSelectionToolbar
        containerRef={containerRef}
        controlsPosition={options.controlsPosition as "top" | "bottom" | "hidden"}
        currentPage={currentPage}
        onAddToChat={onAddToChat}
      />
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
      {isToolbarHidden ? (
        <Button
          variant="glass"
          size="icon"
          className="absolute right-3 bottom-3 z-20 h-10 w-10 rounded-none"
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
          onToggleSound={() => updateOptions({ enableSound: !options.enableSound })}
          controlsPosition={options.controlsPosition}
          onPositionChange={(pos) => updateOptions({ controlsPosition: pos })}
          isAiOpen={isAiOpen}
          onToggleAi={toggleAi}
          isSelectMode={isSelectMode}
          onToggleSelectMode={toggleSelectMode}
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
        onResultClick={gotoPage}
        searching={isSearching}
        totalHits={searchResultsCount}
        searchResults={searchResults}
        currentPage={currentPage}
      />
    </>
  )
}

// ── AI overlay (floating panel + stepper) ────────────────────────

function AiOverlay({
  pdfDocument,
  isAiOpen,
  aiLayout,
  chat,
  currentPage,
  pageCount,
  outline,
  gotoPage,
  setHighlight,
  closeAi,
  contextSnippets,
  onRemoveContextSnippet,
  onRestoreContextSnippets,
}: {
  pdfDocument: PDFDocumentProxy | null
  isAiOpen: boolean
  aiLayout: ReturnType<typeof useDraggableResizable>
  chat: ReturnType<typeof useHomeViewer>["chat"]
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  gotoPage: (page: number) => void
  setHighlight: React.Dispatch<React.SetStateAction<HighlightRequest>>
  closeAi: () => void
  contextSnippets: { page: number; text: string }[]
  onRemoveContextSnippet: (index: number) => void
  onRestoreContextSnippets?: (snippets: { page: number; text: string }[]) => void
}) {
  return (
    <AiFloatingPanel
      pdfDocument={pdfDocument}
      currentPage={currentPage}
      pageCount={pageCount}
      outline={outline}
      gotoPage={gotoPage}
      setHighlight={setHighlight}
      isAiOpen={isAiOpen}
      closeAi={closeAi}
      chat={chat}
      aiLayout={aiLayout}
      contextSnippets={contextSnippets}
      onRemoveContextSnippet={onRemoveContextSnippet}
      onRestoreContextSnippets={onRestoreContextSnippets}
    />
  )
}

// ── Home ─────────────────────────────────────────────────────────

export default function Home() {
  const aiLayout = useDraggableResizable()
  const [largeFileDoc, setLargeFileDoc] = React.useState<{ id: string; name: string; size: number } | null>(null)
  const [isSearchOpen, setIsSearchOpen] = React.useState(false)
  const [usageRefreshKey, setUsageRefreshKey] = React.useState(0)
  const [showOnboarding, setShowOnboarding] = React.useState(false)
  const [onboardingStep, setOnboardingStep] = React.useState(0)
  const [contextSnippets, setContextSnippets] = React.useState<{ page: number; text: string }[]>([])
  const { theme, setTheme } = useTheme()

  const themeMounted = React.useSyncExternalStore(subscribeNoop, getSnapshotTrue, getServerSnapshotFalse)
  const toggleTheme = React.useCallback(() => setTheme(theme === "dark" ? "light" : "dark"), [theme, setTheme])
  const {
    isLoaded, pdfSource, isRestoring, options, isSettingsOpen, updateOptions, toggleSettings,
    openDocument, closeDocument, closeSettings, containerRef, isAiOpen, toggleAi,
    closeAi, setHighlight, isToolbarHidden, showToolbar, isReady, currentPage,
    currentPageLabel, pageCount, isRTL, zoomValue, canZoomIn, canZoomOut, loading,
    recordingStatus, recordedVideoUrl, takeScreenshot, startRecording, resetRecording,
    outline, pdfDocument, gotoPage, gotoPageLabel, searchDocument, clearSearch,
    navigateSearch, isSearching, searchResultsCount, searchResults, nextPage, prevPage, firstPage,
    lastPage, zoomIn, zoomOut, chat, recentFiles, deleteRecentDocument,
    openRecentDocument, userName, setUserName, onboardingComplete, setOnboardingComplete,
    isSelectMode, toggleSelectMode,
  } = useHomeViewer()

  useOnboardingTimer(onboardingComplete, setShowOnboarding)
  useKeyboardOpen(pdfSource, openDocument)

  const handleOpenRecent = React.useCallback(async (id: string) => {
    const success = await openRecentDocument(id)
    if (!success) {
      const doc = recentFiles.find((d) => d.id === id)
      if (doc) setLargeFileDoc({ id: doc.id, name: doc.name, size: doc.size })
    }
  }, [openRecentDocument, recentFiles])

  if (!isLoaded) return <AppLoadingScreen />

  const showAiPanel = Boolean(pdfDocument && isAiOpen && aiLayout.initialized && chat.steps.length === 0)
  return (
    <TooltipProvider delayDuration={300}>
      <div className={cn("relative flex h-screen w-screen overflow-hidden bg-background font-sans text-foreground antialiased", isSelectMode && "stratum-select-mode")}>
        {!pdfSource && !isRestoring && (
          <LandingToolbar
            recentFiles={recentFiles}
            toggleSettings={toggleSettings}
            toggleTheme={toggleTheme}
            themeMounted={themeMounted}
            theme={theme}
          />
        )}
        <SettingsDialog
          open={isSettingsOpen}
          options={options}
          onChange={updateOptions}
          isRTL={isRTL}
          pageCount={pageCount}
          onClose={closeSettings}
          userName={userName}
          onUserNameChange={setUserName}
          onStorageSaved={() => setUsageRefreshKey((k) => k + 1)}
        />
        <div className="relative flex flex-1 flex-col overflow-hidden">
          {pdfSource != null && (
            <ViewerHeader
              source={pdfSource}
              onCloseDocument={closeDocument}
              onToggleSettings={toggleSettings}
              onSearch={() => setIsSearchOpen((prev) => !prev)}
            />
          )}
          {pdfSource != null && (
            <PdfViewerContent
              containerRef={containerRef} isReady={isReady} pageCount={pageCount}
              currentPage={currentPage} currentPageLabel={currentPageLabel}
              outline={outline} pdfDocument={pdfDocument} gotoPage={gotoPage}
              gotoPageLabel={gotoPageLabel} zoomValue={zoomValue}
              prevPage={prevPage} nextPage={nextPage} firstPage={firstPage}
              lastPage={lastPage} zoomIn={zoomIn} zoomOut={zoomOut}
              canZoomIn={canZoomIn} canZoomOut={canZoomOut}
              loading={loading} isToolbarHidden={isToolbarHidden}
              showToolbar={showToolbar} takeScreenshot={takeScreenshot}
              startRecording={startRecording} recordingStatus={recordingStatus}
              options={options} updateOptions={updateOptions}
              isAiOpen={isAiOpen} toggleAi={toggleAi}
              isSelectMode={isSelectMode} toggleSelectMode={toggleSelectMode}
              isSearchOpen={isSearchOpen} setIsSearchOpen={setIsSearchOpen}
              searchDocument={searchDocument} clearSearch={clearSearch}
              navigateSearch={navigateSearch} isSearching={isSearching}
              searchResultsCount={searchResultsCount}
              searchResults={searchResults}
                onAddToChat={(text, page) => {
                   setContextSnippets((prev) => [...prev, { page, text }])
                   chat.setInputText((prev) => prev + "\uFFFC ")
                 }}
            />
          )}
          {pdfSource == null && !isRestoring && (
            <LandingPages
              recentFiles={recentFiles} handleOpenRecent={handleOpenRecent}
              deleteRecentDocument={deleteRecentDocument} openDocument={openDocument}
              userName={userName} usageRefreshKey={usageRefreshKey}
              onboardingComplete={onboardingComplete} showOnboarding={showOnboarding}
              onboardingStep={onboardingStep} setOnboardingStep={setOnboardingStep}
              setUserName={setUserName} setOnboardingComplete={setOnboardingComplete}
            />
          )}
        </div>
        {showAiPanel && (
          <AiOverlay
            pdfDocument={pdfDocument} isAiOpen={isAiOpen} aiLayout={aiLayout}
            chat={chat} currentPage={currentPage} pageCount={pageCount}
            outline={outline} gotoPage={gotoPage} setHighlight={setHighlight}
            closeAi={closeAi}
            contextSnippets={contextSnippets}
            onRemoveContextSnippet={(index) => {
              setContextSnippets((prev) => prev.filter((_, i) => i !== index))
              chat.setInputText((prev) => {
                const parts = prev.split('\uFFFC')
                parts[index] += parts[index + 1] ?? ''
                parts.splice(index + 1, 1)
                return parts.join('\uFFFC')
              })
            }}
            onRestoreContextSnippets={(snippets) => setContextSnippets(snippets)}
          />
        )}
        {pdfSource && chat.steps.length > 0 && (
          <FloatingStepper
            steps={chat.steps} currentStepIndex={chat.currentStepIndex}
            isAutoplayActive={chat.isAutoplayActive} autoplayProgress={chat.autoplayProgress}
            onNextStep={chat.nextStep} onPrevStep={chat.prevStep}
            onToggleAutoplay={chat.toggleAutoplay} onExitStepper={chat.exitStepper}
            isSpeakingLoading={chat.isSpeakingLoading} speakingText={chat.speakingText}
            speakingCharIndex={chat.speakingCharIndex} coords={chat.highlightCoords}
            onNavigateToStep={() => { const p = chat.steps[chat.currentStepIndex]?.page; if (p != null) gotoPage(p) }}
          />
        )}
        <FullScreenDropOverlay onFileSelect={openDocument} />
        <RecordingModal
          status={recordingStatus} videoUrl={recordedVideoUrl} onClose={resetRecording}
        />
        <LargeFileModal
          isOpen={largeFileDoc !== null} documentId={largeFileDoc?.id ?? ""}
          documentName={largeFileDoc?.name ?? ""} expectedSize={largeFileDoc?.size ?? 0}
          onClose={() => setLargeFileDoc(null)} onFileSelect={openDocument}
        />
      </div>
    </TooltipProvider>
  )
}
