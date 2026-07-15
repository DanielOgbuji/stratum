import { useTheme } from "next-themes"
import { type RefObject, useCallback, useEffect } from "react"
import { useViewerRecorder } from "~/hooks/use-viewer-recorder"
import { useViewerSessionProgress } from "~/hooks/use-viewer-session-progress"
import {
  forceStratumRedraw,
  gotoPageLabel as gotoStratumPageLabel,
  takeStratumScreenshot,
} from "~/hooks/viewer/engine/actions"
import { useSearchOperations } from "~/hooks/viewer/use-search-operations"
import { useSearchResults } from "~/hooks/viewer/use-search-results"
import {
  syncDynamicViewerOptions,
  syncMockupModeOptions,
} from "~/hooks/viewer/engine/dynamic-options"
import { useStratumKeyboardShortcuts } from "~/hooks/viewer/engine/use-stratum-keyboard-shortcuts"
import { useViewerFileData } from "~/hooks/viewer/engine/use-viewer-file-data"
import { usePdfHighlight } from "~/hooks/viewer/engine/use-pdf-highlight"
import { useViewerZoom } from "~/hooks/viewer/engine/use-viewer-zoom"
import { useEngineLifecycle } from "~/hooks/viewer/engine/use-engine-lifecycle"
import type {
  ViewerOptions,
} from "~/hooks/viewer/engine/types"
import type { HighlightRequest } from "~/hooks/viewer/engine/pdf-highlight"

export { DEFAULT_VIEWER_OPTIONS } from "~/hooks/viewer/engine/types"
export type {
  PDFDocumentProxy,
  PDFOutlineItem,
  PDFPageProxy,
  PDFPageRenderParameters,
  PDFPageRenderTask,
  PDFPageViewport,
  PDFPageViewportOptions,
  RecordingStatus,
  ResolvedOutlineItem,
  StratumAppInstance,
  StratumEngine,
  StratumPage,
  StratumViewer,
  ViewerOptions,
} from "~/hooks/viewer/engine/types"

export function useStratumViewer(
  containerRef: RefObject<HTMLDivElement | null>,
  source: string | File | null,
  options: ViewerOptions,
  highlight: HighlightRequest = null,
) {
  const { resolvedTheme } = useTheme()
  const hardcodedBgColor = resolvedTheme === "dark" ? "#262626" : "#E2E8F0"

  const { loadProgress, saveProgress } = useViewerSessionProgress()
  const { recordingStatus, recordedVideoUrl, startRecording, resetRecording } =
    useViewerRecorder(hardcodedBgColor)

  const { appRef, wrapActivePdfDocument } = usePdfHighlight(highlight)
  const { zoomValue, zoomBounds, syncZoomState } = useViewerZoom()

  const onFirstMatchFound = useCallback((pageNum: number) => {
    appRef.current?.gotoPage(pageNum)
  }, [appRef])

  const setLoading = useCallback((_loading: boolean) => {
    // handled internally in lifecycle state
  }, [])

  const fileData = useViewerFileData({ source, setLoading })

  const lifecycle = useEngineLifecycle({
    containerRef,
    source,
    options,
    fileData,
    hardcodedBgColor,
    appRef,
    wrapActivePdfDocument,
    loadProgress,
    saveProgress,
    syncZoomState,
    onFirstMatchFound,
  })

  useEffect(() => {
    const appInstance = appRef.current
    if (!appInstance || !lifecycle.isReady) return

    syncDynamicViewerOptions({
      appInstance,
      options,
      setIsRTL: lifecycle.setIsRTL,
      backgroundColor: hardcodedBgColor,
    })
  }, [
    lifecycle.isReady,
    lifecycle.setIsRTL,
    hardcodedBgColor,
    options.backgroundImage,
    options.backGroundSize,
    options.backGroundRepeat,
    options.color3DCover,
    options.color3DSheets,
    options.spiralColor,
    options.flexibility,
    options.zoomRatio,
    options.duration,
    options.flipbook3DTiltAngleUp,
    options.flipbook3DTiltAngleLeft,
    options.is3D,
    options.pageMode,
    options.bookletMode,
    options.readDirection,
    options.paddingLeft,
    options.paddingRight,
    options.paddingTop,
    options.paddingBottom,
    options.enableSound,
    options,
    appRef,
  ])

  useEffect(() => {
    const appInstance = appRef.current
    if (!appInstance || !lifecycle.isReady) return

    syncMockupModeOptions(appInstance, options)
  }, [
    lifecycle.isReady,
    options.mockupMode,
    options.sceneR,
    options.sceneP,
    options.cameraZ,
    options.page1,
    options.page2,
    options.page3,
    options.pageRotation,
    options,
    lifecycle.currentPage,
    appRef,
  ])

  const takeScreenshot = useCallback(() => {
    takeStratumScreenshot(appRef.current)
  }, [appRef])

  const { searchDocument, aiSearchDocument, clearSearch, navigateSearch } =
    useSearchOperations({ appRef })

  const searchResults = useSearchResults({
    appRef,
    isSearching: lifecycle.isSearching,
    searchGeneration: lifecycle.searchGeneration,
    outline: lifecycle.outline,
  })

  useStratumKeyboardShortcuts({
    appRef,
    onScreenshot: takeScreenshot,
    onStartRecording: startRecording,
  })

  return {
    isReady: lifecycle.isReady,
    currentPage: lifecycle.currentPage,
    currentPageLabel: lifecycle.currentPageLabel,
    pageCount: lifecycle.pageCount,
    isRTL: lifecycle.isRTL,
    zoomValue,
    canZoomIn: zoomValue < zoomBounds.max,
    canZoomOut: zoomValue > zoomBounds.min,
    loading: lifecycle.loading,
    recordingStatus,
    recordedVideoUrl,
    takeScreenshot,
    startRecording: () => startRecording(appRef.current),
    resetRecording,
    outline: lifecycle.outline,
    pdfDocument: lifecycle.pdfDocument,
    forceRedraw: () => forceStratumRedraw(appRef.current),
    gotoPage: (page: number) => appRef.current?.gotoPage(page),
    gotoPageLabel: (label: string) =>
      gotoStratumPageLabel(appRef.current, label),
    nextPage: () => appRef.current?.next(),
    prevPage: () => appRef.current?.prev(),
    firstPage: () => appRef.current?.start(),
    lastPage: () => appRef.current?.end(),
    zoomIn: () => {
      appRef.current?.zoom(1)
      syncZoomState(appRef.current)
    },
    zoomOut: () => {
      appRef.current?.zoom(-1)
      syncZoomState(appRef.current)
    },
    searchDocument,
    clearSearch,
    navigateSearch,
    aiSearchDocument,
    isSearching: lifecycle.isSearching,
    searchResultsCount: lifecycle.searchResultsCount,
    searchResults,
  }
}
