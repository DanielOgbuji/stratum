import { type RefObject, useCallback, useEffect, useRef, useState } from "react"
import { useViewerRecorder } from "~/hooks/use-viewer-recorder"
import { useViewerSessionProgress } from "~/hooks/use-viewer-session-progress"
import { createEngine } from "~/lib/stratum-engine"
import { pdfjsLib } from "~/lib/stratum-engine-wrapper"
import { saveDocumentToBookshelf } from "~/lib/save-document"
import {
  forceStratumRedraw,
  gotoPageLabel as gotoStratumPageLabel,
  takeStratumScreenshot,
} from "~/hooks/viewer/engine/actions"
import {
  legacySearchDocument,
  clearEngineSearch,
} from "~/lib/legacy-search"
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

function patchEngineInstanceForSearch(
  instance: StratumAppInstance,
  onSearchStateChange: (searching: boolean) => void,
  onSearchResultsChange: (totalHits: number) => void,
  onFirstMatchFound: (pageNum: number) => void
) {
  const appInstance = instance as any
  if (!appInstance) return

  let firstMatchNavigated = false

  appInstance.searchResults = {
    html: (val: string) => {
      if (val === "") {
        firstMatchNavigated = false
      }
    },
    append: () => {},
  }

  appInstance.searchContainer = {
    addClass: (cls: string) => {},
    removeClass: (cls: string) => {},
  }

  if (!appInstance.updateSearchInfo) {
    appInstance.updateSearchInfo = () => {}
  }
  if (!appInstance.ui) {
    appInstance.ui = {
      update: () => {},
    }
  }

  const provider = appInstance.provider
  if (provider) {
    provider.clearSearch = function () {
      provider.searchHits = []
      provider.searchHitItemsCache = []
      provider.totalHits = 0
      provider.textSearch = ""
      firstMatchNavigated = false
      onSearchStateChange(false)
      onSearchResultsChange(0)

      if (appInstance.searchResults && typeof appInstance.searchResults.html === "function") {
        appInstance.searchResults.html("")
      }

      if (appInstance.container && typeof appInstance.container.find === "function") {
        appInstance.container.find(".df-search-hits").remove()
        appInstance.container.removeClass("df-search-open")
      }
    }

    provider.search = function (text: string) {
      if (provider.textSearch === text) return
      provider.clearSearch()
      if (text.length < 3 && text !== "") {
        return
      }
      provider.textSearch = text
      provider.textSearchLength = text.length

      if (text === "") {
        return
      }

      onSearchStateChange(true)
      if (appInstance.container && typeof appInstance.container.addClass === "function") {
        appInstance.container.addClass("df-search-open")
      }

      const currentSearchText = text
      let pageNum = 1
      const totalPages = provider.pageCount || 0
      const BATCH_SIZE = 25

      const searchBatch = () => {
        if (provider.textSearch !== currentSearchText) return
        if (pageNum > totalPages) {
          onSearchStateChange(false)
          return
        }

        const end = Math.min(pageNum + BATCH_SIZE - 1, totalPages)
        const batchPages: number[] = []
        for (let i = pageNum; i <= end; i++) batchPages.push(i)

        Promise.all(
          batchPages.map(pNum =>
            provider.searchPage(pNum)
              .then((textContent: string) => ({ pNum, textContent }))
              .catch(() => ({ pNum, textContent: "" }))
          )
        ).then(results => {
          if (provider.textSearch !== currentSearchText) return

          for (const { pNum, textContent } of results) {
            if (!textContent) {
              provider.searchHits[pNum] = []
              continue
            }

            const myRegexp = new RegExp(currentSearchText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), 'gi')
            let result
            const hits: any[] = []
            while ((result = myRegexp.exec(textContent))) {
              hits.push({
                index: result.index,
                length: provider.textSearchLength
              })
            }
            provider.searchHits[pNum] = hits
            if (hits.length > 0) {
              provider.totalHits += hits.length
              if (!firstMatchNavigated) {
                firstMatchNavigated = true
                onFirstMatchFound(pNum)
              }
            }
          }

          const activePage = appInstance.currentPageNumber || 1
          if (activePage >= pageNum && activePage <= end) {
            const hits = provider.searchHits[activePage]
            if (hits && hits.length > 0 && appInstance.viewer && typeof appInstance.viewer.isActivePage === "function" && appInstance.viewer.isActivePage(activePage)) {
              provider.processTextContent(activePage, appInstance.viewer.getTextElement(activePage, true))
              if (appInstance.ui && typeof appInstance.ui.update === "function") {
                appInstance.ui.update()
              }
            }
          }

          onSearchResultsChange(provider.totalHits || 0)
          pageNum = end + 1
          searchBatch()
        })
      }

      searchBatch()
    }

    provider.renderSearchHits = function (searchItems: any, textData: any, element: any, viewport: any) {
      if (searchItems && searchItems.length > 0) {
        textData.items = searchItems
        let task: any, taskPromise: any
        const activePdfjsLib = pdfjsLib || (window as any).pdfjsLib
        if (activePdfjsLib && activePdfjsLib.TextLayer) {
          task = new activePdfjsLib.TextLayer({
            textContentSource: textData,
            viewport: viewport,
            container: element
          })
          taskPromise = task.render()
        } else if (activePdfjsLib && typeof activePdfjsLib.renderTextLayer === "function") {
          task = activePdfjsLib.renderTextLayer({
            textContentSource: textData,
            textContent: textData,
            container: element,
            viewport: viewport,
            textDivs: []
          })
          taskPromise = task.promise
        } else {
          return
        }

        let index = 0
        taskPromise.then(function () {
          let _task_textDivs
          const divs = (_task_textDivs = task.textDivs) !== null && _task_textDivs !== void 0 ? _task_textDivs : task._textDivs
          if (divs) {
            divs.forEach(function (div: any) {
              const item = textData.items[index]
              if (!item) return
              let _html = "", pos = 0, length = 0, _searchPart = 0
              if (item.searchHits) {
                for (_searchPart = 0; _searchPart < item.searchHits.length; _searchPart++) {
                  _html += item.str.substring(pos, item.searchHits[_searchPart].start)
                  pos = item.searchHits[_searchPart].start
                  length = item.searchHits[_searchPart].length
                  _html += '<span class="df-search-highlight" style="background-color: rgba(139, 92, 246, 0.4) !important; position: relative !important;">' + item.str.substring(pos, pos + length) + '</span>'
                  pos += length
                }
              }
              _html += item.str.substring(pos, item.str.length)
              index++
              div.innerHTML = _html
              div.classList.add("df-search-hits")
            })
          }
        }).catch(function () {})
      }
    }
  }
}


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
  const [isSearching, setIsSearching] = useState(false)
  const [searchResultsCount, setSearchResultsCount] = useState(0)

  const appRef = useRef<StratumAppInstance | null>(null)
  const engineSessionRef = useRef<{ destroy: () => void } | null>(null)
  const highlightRef = useRef<HighlightRequest>(null)
  const savedSourceRef = useRef<object | string | null>(null)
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

  const onFirstMatchFound = useCallback((pageNum: number) => {
    appRef.current?.gotoPage(pageNum)
  }, [])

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

  const triggerSearchHighlight = useCallback((instance: StratumAppInstance, pageNum: number) => {
    const provider = (instance as any).provider as any
    if (!provider?.textSearch) return
    const textElement = (instance.viewer as any)?.getTextElement?.(pageNum, true)
    if (textElement) {
      provider.processTextContent(pageNum, textElement)
      if ((instance as any).ui?.update) (instance as any).ui.update()
    }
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

      triggerSearchHighlight(instance, instance.currentPageNumber)
    },
    [saveProgress, triggerSearchHighlight]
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
        patchEngineInstanceForSearch(instance, setIsSearching, setSearchResultsCount, onFirstMatchFound)
        wrapActivePdfDocument(instance)
        handleDocumentLoad(instance)
      },
      onReady: (instance) => {
        if (!active) return
        patchEngineInstanceForSearch(instance, setIsSearching, setSearchResultsCount, onFirstMatchFound)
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

          if (source instanceof File && savedSourceRef.current !== source) {
            savedSourceRef.current = source
            saveDocumentToBookshelf(instance, wrappedPdfDoc, source, libraryFolderHandle ?? null, { current: pendingFileHandleRef?.current ?? null }).catch(console.error)
          }
        }

        // Prime text extraction so first user search is fast
        setTimeout(() => {
          const prov = (instance as any).provider
          if (!prov?.search) return
          prov.search("x7k9m2p")
          const checkDone = setInterval(() => {
            if (prov.textSearch !== "x7k9m2p") { clearInterval(checkDone); return }
            const pageCount = prov.pageCount || 0
            const processed = Object.keys(prov.searchHits || {}).length
            if (pageCount > 0 && processed >= pageCount) {
              clearInterval(checkDone)
              prov.search("")
            }
          }, 300)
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

  const searchDocument = useCallback(
    (query: string) => {
      const provider = appRef.current?.provider as any
      if (!provider || typeof provider.search !== "function") return
      provider.search(query)
    },
    []
  )

  const aiSearchDocument = useCallback(
    async (query: string, signal?: AbortSignal) => {
      const provider = appRef.current?.provider as any
      if (!provider) return []
      return legacySearchDocument(provider, query, signal)
    },
    []
  )

  const clearSearch = useCallback(() => {
    const provider = appRef.current?.provider as any
    if (!provider) return
    if (typeof provider.search === "function") {
      provider.search("")
    }
    clearEngineSearch(provider)
  }, [])

  const navigateSearch = useCallback((direction: "next" | "prev") => {
    const provider = appRef.current?.provider as any
    if (!provider || !provider.searchHits) return

    const totalPages = provider.pageCount || 0
    const activeApp = appRef.current
    if (!activeApp) return
    const currentPage = activeApp.currentPageNumber || 1

    // Find all pages with hits
    const matchedPages: number[] = []
    for (let p = 1; p <= totalPages; p++) {
      const hits = provider.searchHits[p]
      if (hits && hits.length > 0) {
        matchedPages.push(p)
      }
    }

    if (matchedPages.length === 0) return

    let targetPage = currentPage
    if (direction === "next") {
      // Find first matched page > currentPage
      const next = matchedPages.find(p => p > currentPage)
      targetPage = next !== undefined ? next : matchedPages[0] // Wrap around
    } else {
      // Find first matched page < currentPage (searching backwards)
      const prev = [...matchedPages].reverse().find(p => p < currentPage)
      targetPage = prev !== undefined ? prev : matchedPages[matchedPages.length - 1] // Wrap around
    }

    activeApp.gotoPage(targetPage)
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
    searchDocument,
    clearSearch,
    navigateSearch,
    aiSearchDocument,
    isSearching,
    searchResultsCount,
  }
}

