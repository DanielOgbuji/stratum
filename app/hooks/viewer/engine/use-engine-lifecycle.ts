import { useEffect, useRef, useCallback, useState } from "react"
import type { RefObject } from "react"
import { createEngine } from "~/lib/stratum-engine"
import { saveDocumentToBookshelf } from "~/lib/save-document"
import { getPdfFingerprint, resolveDocumentOutline } from "~/hooks/viewer/engine/pdf-document"
import { patchEngineInstanceForSearch, triggerSearchHighlight, primeEngineSearch } from "~/hooks/viewer/engine/pdf-search"
import type { StratumAppInstance, ViewerOptions, PDFDocumentProxy, ResolvedOutlineItem } from "~/hooks/viewer/engine/types"

function resetEngineState(params: {
  appRef: React.RefObject<StratumAppInstance | null>
  syncZoomState: (instance?: StratumAppInstance | null) => void
  setIsReady: (v: boolean) => void
  setOutline: (v: ResolvedOutlineItem[] | null) => void
  setPdfDocument: (v: PDFDocumentProxy | null) => void
  setIsRTL: (v: boolean) => void
}) {
  params.setIsReady(false)
  params.setOutline(null)
  params.setPdfDocument(null)
  params.setIsRTL(false)
  params.appRef.current = null
  params.syncZoomState(null)
}

interface UseEngineLifecycleProps {
  containerRef: RefObject<HTMLDivElement | null>
  source: string | File | null
  options: ViewerOptions
  fileData: Uint8Array | null
  hardcodedBgColor: string
  appRef: React.RefObject<StratumAppInstance | null>
  wrapActivePdfDocument: (instance: StratumAppInstance) => PDFDocumentProxy | null
  loadProgress: (fingerprint: string) => Promise<number | null | undefined>
  saveProgress: (fingerprint: string, page: number) => void
  syncZoomState: (instance?: StratumAppInstance | null) => void
  onFirstMatchFound: (pageNum: number) => void
}

export function useEngineLifecycle({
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
}: UseEngineLifecycleProps) {
  const [isReady, setIsReady] = useState(false)
  const [outline, setOutline] = useState<ResolvedOutlineItem[] | null>(null)
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [currentPageLabel, setCurrentPageLabel] = useState("")
  const [pageCount, setPageCount] = useState(0)
  const [isRTL, setIsRTL] = useState(false)
  const [loading, setLoading] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [searchResultsCount, setSearchResultsCount] = useState(0)
  const [searchGeneration, setSearchGeneration] = useState(0)

  const engineSessionRef = useRef<{ destroy: () => void } | null>(null)
  const savedSourceRef = useRef<object | string | null>(null)
  const optionsRef = useRef(options)
  optionsRef.current = options
  const bgColorRef = useRef(hardcodedBgColor)
  bgColorRef.current = hardcodedBgColor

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

      triggerSearchHighlight(instance, instance.currentPageNumber)
    },
    [saveProgress]
  )

  const handleDocumentLoad = useCallback(
    (instance: StratumAppInstance) => {
      const fingerprint = getPdfFingerprint(instance.provider.pdfDocument)
      if (!fingerprint) return

      void loadProgress(fingerprint).then((savedPage) => {
        if (savedPage == null) return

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

  useEffect(() => {
    if (!containerRef.current || !source) {
      resetEngineState({ appRef, syncZoomState, setIsReady, setOutline, setPdfDocument, setIsRTL })
      return
    }

    containerRef.current.style.backgroundColor = bgColorRef.current // eslint-disable-line react-compiler/react-compiler
    let active = true
    let primeSearchTimer: ReturnType<typeof setTimeout> | undefined

    setLoading(true)

    void createEngine({
      container: containerRef.current,
      source,
      fileData,
      options: optionsRef.current,
      onDocumentLoad: (instance) => {
        patchEngineInstanceForSearch(instance, {
          onSearchStateChange: setIsSearching,
          onSearchResultsChange: setSearchResultsCount,
          onFirstMatchFound,
          onSearchGenerationChange: setSearchGeneration,
        })
        wrapActivePdfDocument(instance)
        handleDocumentLoad(instance)
      },
      onReady: (instance) => {
        if (!active) return
        patchEngineInstanceForSearch(instance, {
          onSearchStateChange: setIsSearching,
          onSearchResultsChange: setSearchResultsCount,
          onFirstMatchFound,
          onSearchGenerationChange: setSearchGeneration,
        })
        appRef.current = instance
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
          setPdfDocument(wrappedPdfDoc)
          resolveDocumentOutline(wrappedPdfDoc)
            .then((resolvedOutline) => {
              if (active) setOutline(resolvedOutline)
            })
            .catch((error: Error) => {
              console.error("Failed to resolve PDF outline:", error)
            })

          if (source instanceof File && savedSourceRef.current !== source) {
            savedSourceRef.current = source
            saveDocumentToBookshelf(instance, wrappedPdfDoc, source).catch(console.error)
          }
        }

        primeSearchTimer = setTimeout(() => {
          primeEngineSearch(instance)
        }, 2000)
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
      if (primeSearchTimer) clearTimeout(primeSearchTimer)
      engineSessionRef.current?.destroy()
      engineSessionRef.current = null
      resetEngineState({ appRef, syncZoomState, setIsReady, setOutline, setPdfDocument, setIsRTL })
    }
  }, [source, fileData, handleDocumentLoad, handlePageChanged, containerRef, syncZoomState, wrapActivePdfDocument, onFirstMatchFound, appRef,
    // Engine-constructor-only — recreate engine when these change
    options.enableDebugLog, options.mockupMode, options.texturePowerOfTwo, options.restrictOrbitControl,
    options.pageSize, options.pageScale, options.viewerType, options.maxDPI,
    options.fakeZoom, options.progressiveZoom, options.maxTextureSize, options.cover3DType,
    options.flipbookHardPages, options.stackCount, options.hasSpiral, options.calendarMode, options.enableAnnotation, options.is3D, options.pageMode,
  ])

  return {
    isReady, outline, pdfDocument, currentPage, currentPageLabel, pageCount, isRTL, setIsRTL,
    loading, setLoading, isSearching, setIsSearching, searchResultsCount, setSearchResultsCount, searchGeneration,
  }
}
