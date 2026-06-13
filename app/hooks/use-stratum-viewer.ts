import { type RefObject, useCallback, useEffect, useRef, useState } from "react"
import { useViewerRecorder } from "~/hooks/use-viewer-recorder"
import { useViewerSessionProgress } from "~/hooks/use-viewer-session-progress"
import { createEngine } from "~/lib/stratum-engine"
import { db, evictStaleData, type DocumentMetadata } from "~/lib/db"
import { renderPageToPng } from "~/lib/pdf-render"
import {
  forceStratumRedraw,
  gotoPageLabel as gotoStratumPageLabel,
  takeStratumScreenshot,
} from "~/hooks/viewer/engine/actions"
import {
  getPdfFingerprint,
  isPDFDocumentProxy,
  resolveDocumentOutline,
} from "~/hooks/viewer/engine/pdf-document"
import {
  redrawPdfHighlight,
  wrapPdfDocumentWithHighlight,
  type HighlightRequest,
} from "~/hooks/viewer/engine/pdf-highlight"
import {
  syncDynamicViewerOptions,
  syncMockupModeOptions,
} from "~/hooks/viewer/engine/dynamic-options"
import { useStratumKeyboardShortcuts } from "~/hooks/viewer/engine/use-stratum-keyboard-shortcuts"
import { useViewerFileData } from "~/hooks/viewer/engine/use-viewer-file-data"
import type {
  PDFDocumentProxy,
  ResolvedOutlineItem,
  StratumAppInstance,
  ViewerOptions,
} from "~/hooks/viewer/engine/types"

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
  pendingFileHandleRef?: RefObject<FileSystemFileHandle | null>,
  libraryFolderHandle?: FileSystemDirectoryHandle | null
) {
  const [app, setApp] = useState<StratumAppInstance | null>(null)
  const [isReady, setIsReady] = useState(false)
  const [outline, setOutline] = useState<ResolvedOutlineItem[] | null>(null)
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [currentPageLabel, setCurrentPageLabel] = useState("")
  const [pageCount, setPageCount] = useState(0)
  const [isRTL, setIsRTL] = useState(false)
  const [loading, setLoading] = useState(false)
  const [zoomValue, setZoomValue] = useState(1)
  const [zoomBounds, setZoomBounds] = useState({ min: 1, max: 1 })

  const appRef = useRef<StratumAppInstance | null>(null)
  const engineSessionRef = useRef<{ destroy: () => void } | null>(null)
  const highlightRef = useRef<HighlightRequest>(null)
  const fileData = useViewerFileData({ source, setLoading })
  const { loadProgress, saveProgress } = useViewerSessionProgress()
  const { recordingStatus, recordedVideoUrl, startRecording, resetRecording } =
    useViewerRecorder(options.backgroundColor)

  useEffect(() => {
    highlightRef.current = highlight
  }, [highlight])

  useEffect(() => {
    redrawPdfHighlight(appRef.current)
  }, [highlight])

  const syncZoomState = useCallback((instance?: StratumAppInstance | null) => {
    const activeApp = instance ?? appRef.current
    if (!activeApp) {
      setZoomValue(1)
      setZoomBounds({ min: 1, max: 1 })
      return
    }

    setZoomValue(activeApp.zoomValue ?? 1)
    setZoomBounds({
      min: activeApp.viewer?.minZoom ?? 1,
      max: activeApp.viewer?.maxZoom ?? 1,
    })
  }, [])

  const handlePageChanged = useCallback(
    (instance: StratumAppInstance) => {
      setCurrentPage(instance.currentPageNumber)

      if (typeof instance.getCurrentLabel === "function") {
        setCurrentPageLabel(String(instance.getCurrentLabel()))
      }

      const fingerprint = getPdfFingerprint(instance.provider.pdfDocument)
      if (fingerprint) {
        saveProgress(fingerprint, instance.currentPageNumber)
      }
    },
    [saveProgress]
  )

  const handleDocumentLoad = useCallback(
    (instance: StratumAppInstance) => {
      const fingerprint = getPdfFingerprint(instance.provider.pdfDocument)
      if (!fingerprint) return

      loadProgress(fingerprint).then((savedPage) => {
        if (savedPage === null || savedPage === undefined) return

        const validPage = instance.getValidPage(savedPage)
        instance.currentPageNumber = validPage
        setCurrentPage(validPage)
        instance.gotoPage(validPage)

        if (typeof instance.getCurrentLabel === "function") {
          setCurrentPageLabel(String(instance.getCurrentLabel()))
        }
      })
    },
    [loadProgress]
  )

  const wrapActivePdfDocument = useCallback((instance: StratumAppInstance) => {
    const pdfDoc = instance.provider?.pdfDocument
    if (!pdfDoc || !isPDFDocumentProxy(pdfDoc)) {
      return null
    }

    const wrappedPdfDoc = wrapPdfDocumentWithHighlight(pdfDoc, highlightRef)
    instance.provider.pdfDocument = wrappedPdfDoc
    setPdfDocument(wrappedPdfDoc)
    return wrappedPdfDoc
  }, [])

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.style.backgroundColor = options.backgroundColor
    }
  }, [containerRef, options.backgroundColor])

  useEffect(() => {
    if (!containerRef.current || !source) {
      resetViewerState()
      return
    }

    let active = true

    setLoading(true)

    createEngine({
      container: containerRef.current,
      source,
      fileData,
      options,
      onDocumentLoad: (instance) => {
        wrapActivePdfDocument(instance)
        handleDocumentLoad(instance)
      },
      onReady: (instance) => {
        if (!active) return
        appRef.current = instance
        setApp(instance)
        setIsReady(true)
        setLoading(false)
        setPageCount(instance.pageCount)
        setIsRTL(instance.isRTL)
        syncZoomState(instance)

        if (typeof instance.getCurrentLabel === "function") {
          setCurrentPageLabel(String(instance.getCurrentLabel()))
        }

        const wrappedPdfDoc = wrapActivePdfDocument(instance)
        if (wrappedPdfDoc) {
          resolveDocumentOutline(wrappedPdfDoc)
            .then((resolvedOutline) => {
              if (active) setOutline(resolvedOutline)
            })
            .catch((error: Error) => {
              console.error("Failed to resolve PDF outline:", error)
            })
            
          const fingerprint = getPdfFingerprint(wrappedPdfDoc)
          if (fingerprint && source instanceof File) {
            (async () => {
              let savedToFolder = false
              if (libraryFolderHandle) {
                try {
                  const perm = await libraryFolderHandle.queryPermission({ mode: "readwrite" })
                  if (perm === "granted" || (await libraryFolderHandle.requestPermission({ mode: "readwrite" })) === "granted") {
                    const fileHandle = await libraryFolderHandle.getFileHandle(`${fingerprint}.pdf`, { create: true })
                    const writable = await fileHandle.createWritable()
                    await writable.write(source)
                    await writable.close()
                    savedToFolder = true
                  }
                } catch (err) {
                  console.error("Failed to save to library folder:", err)
                }
              }

              try {
                const existingDoc = await db.documents.get(fingerprint)
                const coverUrl = (existingDoc && existingDoc.coverUrl)
                  ? existingDoc.coverUrl
                  : await renderPageToPng(wrappedPdfDoc, 1)

                const shouldStoreBlob = !savedToFolder && source.size <= 50 * 1024 * 1024
                const handle = pendingFileHandleRef?.current

                const docData: DocumentMetadata = {
                  id: fingerprint,
                  name: source.name,
                  size: source.size,
                  pageCount: instance.pageCount,
                  coverUrl,
                  lastOpened: Date.now(),
                  fileData: shouldStoreBlob ? source : undefined,
                  fileHandle: handle ?? existingDoc?.fileHandle,
                }

                if (handle) {
                  pendingFileHandleRef.current = null
                }

                await db.documents.put(docData)
                await evictStaleData()
              } catch (err) {
                console.error("Failed to save document to bookshelf:", err)
              }
            })().catch(console.error)
          }
        }
      },
      onPageChanged: (instance) => {
        handlePageChanged(instance)
      },
    }).then((session) => {
      if (!active && session) {
        session.destroy()
        return
      }
      engineSessionRef.current = session
    })

    return () => {
      active = false
      engineSessionRef.current?.destroy()
      engineSessionRef.current = null
      resetViewerState()
    }

    function resetViewerState() {
      setIsReady(false)
      setOutline(null)
      setPdfDocument(null)
      setApp(null)
      setIsRTL(false)
      appRef.current = null
      syncZoomState(null)
    }
  }, [
    source,
    fileData,
    options.enableDebugLog,
    options.mockupMode,
    options.texturePowerOfTwo,
    options.pageSize,
    options.pageScale,
    options.viewerType,
    options.is3D,
    options.maxDPI,
    options.fakeZoom,
    options.progressiveZoom,
    options.maxTextureSize,
    options.cover3DType,
    options.flipbookHardPages,
    options.stackCount,
    options.hasSpiral,
    options.calendarMode,
    options.restrictOrbitControl,
    options.enableAnnotation,
    options.pageMode,
    options.bookletMode,
    options.duration,
    options.readDirection,
    options.flexibility,
    options.zoomRatio,
    options.enableSound,
    handleDocumentLoad,
    handlePageChanged,
    containerRef,
    syncZoomState,
    wrapActivePdfDocument,
  ])

  useEffect(() => {
    const appInstance = appRef.current
    if (!appInstance || !isReady) return

    syncDynamicViewerOptions({ appInstance, options, setIsRTL })
  }, [
    isReady,
    options.backgroundColor,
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
  ])

  useEffect(() => {
    const appInstance = appRef.current
    if (!appInstance || !isReady) return

    syncMockupModeOptions(appInstance, options)
  }, [
    isReady,
    options.mockupMode,
    options.sceneR,
    options.sceneP,
    options.cameraZ,
    options.page1,
    options.page2,
    options.page3,
    options.pageRotation,
    currentPage,
  ])

  const takeScreenshot = useCallback(() => {
    takeStratumScreenshot(appRef.current)
  }, [])

  useStratumKeyboardShortcuts({
    appRef,
    onScreenshot: takeScreenshot,
    onStartRecording: startRecording,
  })

  return {
    isReady,
    currentPage,
    currentPageLabel,
    pageCount,
    isRTL,
    zoomValue,
    canZoomIn: zoomValue < zoomBounds.max,
    canZoomOut: zoomValue > zoomBounds.min,
    loading,
    recordingStatus,
    recordedVideoUrl,
    takeScreenshot,
    startRecording: () => startRecording(appRef.current),
    resetRecording,
    outline,
    pdfDocument,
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
      syncZoomState()
    },
    zoomOut: () => {
      appRef.current?.zoom(-1)
      syncZoomState()
    },
  }
}

