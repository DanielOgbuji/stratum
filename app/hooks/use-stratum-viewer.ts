import { useEffect, useRef, useState, useCallback } from "react"
import {
  isPdfDocumentOutlineSource,
  isPdfOutlineItemArray,
  resolvePdfOutline,
  type PDFDocumentOutlineSource,
  type PDFOutlineItem,
  type ResolvedOutlineItem,
} from "~/lib/pdf-outline"
import { useViewerSessionProgress } from "~/hooks/use-viewer-session-progress"
import { useViewerRecorder } from "~/hooks/use-viewer-recorder"
import { STRATUM, THREE, pdfjsWorker } from "~/lib/stratum-engine-wrapper"

export type { PDFOutlineItem, ResolvedOutlineItem } from "~/lib/pdf-outline"

// Declare global interfaces for the Stratum 3D Flipbook Viewer engine
export interface StratumPage {
  sheet: {
    sheetAngle: number
    curveAngle: number
    updateAngle: () => void
  }
}

export interface StratumViewer {
  stage: {
    canvas: HTMLCanvasElement[]
    render: () => void
    ground: {
      shadowMaterial: unknown
      material: unknown
      oldMaterial: unknown
      hasTextureMaterial?: boolean
    }
    renderer: {
      shadowMap: {
        type: number
      }
    }
    spotLight: {
      shadow: {
        radius: number
        bias: number
        mapSize: { width: number; height: number }
        map: { dispose: () => void } | null
        needsUpdate: boolean
      }
      updateMatrix: () => void
    }
  }
  bookWrapper: {
    children: unknown[]
  }
  camera: {
    position: { z: number }
  }
  getPageByNumber: (pageNumber: number) => StratumPage
  refresh: () => void
  setcolor3DCover: (color: string) => void
  rightSheets: { setMatColor: (color: string) => void }
  leftSheets: { setMatColor: (color: string) => void }
  sheets: { matColor: unknown }[]
  flexibility: number
  minZoom?: number
  maxZoom?: number
  updateCSSLayer: () => void
}

export interface StratumAppInstance {
  currentPageNumber: number
  pageCount: number
  zoomValue: number
  isReady: boolean
  isRTL: boolean
  viewer: StratumViewer
  options: Record<string, unknown>
  gotoPage: (page: number) => void
  next: () => void
  prev: () => void
  start: () => void
  end: () => void
  zoom: (delta?: number) => void
  resize: () => void
  renderRequestStart: () => void
  getCurrentLabel: () => string | number
  backGround: { css: (styles: Record<string, string | number>) => void }
  container: {
    removeClass: (cls: string) => { addClass: (cls: string) => void }
    toggleClass: (
      cls: string,
      state: boolean
    ) => { toggleClass: (cls: string, state: boolean) => void }
  }
  getValidPage: (page: number) => number
  provider: {
    pdfDocument: {
      fingerprints?: string[]
      fingerprint?: string
    }
  }
}


export interface StratumEngine {
  defaults: Record<string, unknown>
  Application: new (options: Record<string, unknown>) => StratumAppInstance
  READ_DIRECTION: { LTR: string; RTL: string }
  FLIPBOOK_PAGE_MODE: { AUTO: string; SINGLE: string; DOUBLE: string }
  FLIPBOOK_SINGLE_PAGE_MODE: { BOOKLET: string; ZOOM: string }
  CONTROLS_POSITION: { TOP: string; BOTTOM: string; HIDDEN: string }
  REQUEST_STATUS: { ON: string; OFF: string }
  openFileOptions: Record<string, unknown>
  jQuery?: unknown
}

declare global {
  interface Window {
    STRATUM?: StratumEngine
    jQuery?: unknown
    THREE?: {
      Color: new (color: string | number) => unknown
      PCFShadowMap: number
    }
  }
}

export interface ViewerOptions {
  viewerType: string
  backgroundColor: string
  backgroundImage: string
  is3D: boolean | string
  stackCount: number
  flipbookHardPages: string
  cover3DType: string
  color3DCover: string
  color3DSheets: string
  zoomRatio: number
  duration: number
  flipbook3DTiltAngleUp: number
  flipbook3DTiltAngleLeft: number
  hasSpiral: boolean
  calendarMode: boolean
  spiralColor: string
  pageMode: string
  bookletMode: boolean
  readDirection: string
  flexibility: number
  maxDPI: number
  fakeZoom: number
  progressiveZoom: boolean
  maxTextureSize: number
  backGroundSize: string
  backGroundRepeat: { x: number; y: number }
  sceneR: { x: number; y: number }
  sceneP: { x: number; y: number }
  cameraZ: { x: number; y: number }
  page1: { x: number; y: number }
  page2: { x: number; y: number }
  page3: { x: number; y: number }
  pageSize: string
  pageScale: string
  enableDebugLog: boolean
  mockupMode: boolean
  texturePowerOfTwo: boolean
  restrictOrbitControl: boolean
  pageRotation: number
  // New options
  controlsPosition: string
  paddingLeft: number
  paddingRight: number
  paddingTop: number
  paddingBottom: number
  enableSound: boolean
}

export const DEFAULT_VIEWER_OPTIONS: ViewerOptions = {
  viewerType: "flipbook",
  backgroundColor: "#121212",
  backgroundImage: "",
  is3D: true,
  stackCount: 6,
  flipbookHardPages: "none",
  cover3DType: "none",
  color3DCover: "#aaaaaa",
  color3DSheets: "#ffffff",
  zoomRatio: 1.5,
  duration: 800,
  flipbook3DTiltAngleUp: 0,
  flipbook3DTiltAngleLeft: 0,
  hasSpiral: false,
  calendarMode: false,
  spiralColor: "#888888",
  pageMode: "auto",
  bookletMode: false,
  readDirection: "ltr",
  flexibility: 1,
  maxDPI: 2,
  fakeZoom: 3,
  progressiveZoom: false,
  maxTextureSize: 3200,
  backGroundSize: "auto",
  backGroundRepeat: { x: 1, y: 1 },
  sceneR: { x: 0, y: 0 },
  sceneP: { x: 0, y: 0 },
  cameraZ: { x: 0, y: 0 },
  page1: { x: 0, y: 0 },
  page2: { x: 0, y: 0 },
  page3: { x: 0, y: 0 },
  pageSize: "auto",
  pageScale: "fit",
  enableDebugLog: false,
  mockupMode: false,
  texturePowerOfTwo: false,
  restrictOrbitControl: true,
  pageRotation: 0,
  controlsPosition: "bottom",
  paddingLeft: 0,
  paddingRight: 0,
  paddingTop: 0,
  paddingBottom: 0,
  enableSound: true,
}

export interface PDFPageViewportOptions {
  scale: number
  rotation?: number
  offsetX?: number
  offsetY?: number
  dontFlip?: boolean
}

export interface PDFPageViewport {
  width: number
  height: number
  scale: number
  rotation: number
}

export interface PDFPageRenderParameters {
  canvasContext: CanvasRenderingContext2D
  viewport: PDFPageViewport
}

export interface PDFPageRenderTask {
  promise: Promise<void>
  cancel: () => void
}

export interface PDFPageProxy {
  getViewport: (options: PDFPageViewportOptions) => PDFPageViewport
  render: (params: PDFPageRenderParameters) => PDFPageRenderTask
}

export interface PDFDocumentProxy extends PDFDocumentOutlineSource {
  getOutline: () => Promise<PDFOutlineItem[] | null>
  getPage: (pageNumber: number) => Promise<PDFPageProxy>
  numPages: number
}

function isPDFDocumentProxy(obj: unknown): obj is PDFDocumentProxy {
  return (
    isPdfDocumentOutlineSource(obj) &&
    "getOutline" in obj &&
    typeof (obj as Record<string, unknown>).getOutline === "function" &&
    "getPage" in obj &&
    typeof (obj as Record<string, unknown>).getPage === "function" &&
    "numPages" in obj &&
    typeof (obj as Record<string, unknown>).numPages === "number"
  )
}

export type RecordingStatus = "idle" | "preparing" | "recording" | "finished"

export function useStratumViewer(
  containerRef: React.RefObject<HTMLDivElement | null>,
  source: string | File | null,
  options: ViewerOptions
) {
  const [app, setApp] = useState<StratumAppInstance | null>(null)
  const [isReady, setIsReady] = useState(false)
  const [outline, setOutline] = useState<ResolvedOutlineItem[] | null>(null)
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [currentPageLabel, setCurrentPageLabel] = useState<string>("")
  const [pageCount, setPageCount] = useState(0)
  const [isRTL, setIsRTL] = useState(false)
  const [loading, setLoading] = useState(false)
  const [zoomValue, setZoomValue] = useState(1)
  const [zoomBounds, setZoomBounds] = useState({ min: 1, max: 1 })
  const [fileData, setFileData] = useState<Uint8Array | null>(null)

  // Asynchronously load File object into ArrayBuffer
  useEffect(() => {
    if (source instanceof File) {
      setLoading(true)
      let active = true
      source.arrayBuffer().then((buf) => {
        if (!active) return
        setFileData(new Uint8Array(buf))
        setLoading(false)
      }).catch((err: unknown) => {
        if (!active) return
        console.error("Failed to read file:", err)
        setLoading(false)
      })
      return () => {
        active = false
      }
    } else {
      setFileData(null)
    }
  }, [source])

  const appRef = useRef<StratumAppInstance | null>(null)
  const sourceUrlRef = useRef<string | null>(null)

  // Delegate progress and recording states to specialized hooks
  const { loadProgress, saveProgress } = useViewerSessionProgress()
  const { recordingStatus, recordedVideoUrl, startRecording, resetRecording } =
    useViewerRecorder(options.backgroundColor)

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

  // Helper to extract fingerprint from PDF document
  const getFingerprint = useCallback(
    (pdfDoc: {
      fingerprints?: string[]
      fingerprint?: string
    }): string | undefined => {
      if (pdfDoc.fingerprints && pdfDoc.fingerprints.length > 0) {
        return pdfDoc.fingerprints[0]
      }
      return pdfDoc.fingerprint
    },
    []
  )

  // Cleanup active source URL
  const cleanupSourceUrl = useCallback(() => {
    if (sourceUrlRef.current && sourceUrlRef.current.startsWith("blob:")) {
      URL.revokeObjectURL(sourceUrlRef.current)
      sourceUrlRef.current = null
    }
  }, [])

  // Sync state helpers
  const handlePageChanged = useCallback(
    (instance: StratumAppInstance) => {
      setCurrentPage(instance.currentPageNumber)
      if (typeof instance.getCurrentLabel === "function") {
        setCurrentPageLabel(String(instance.getCurrentLabel()))
      }
      const docFingerprint = getFingerprint(instance.provider.pdfDocument)
      if (docFingerprint) {
        saveProgress(docFingerprint, instance.currentPageNumber)
      }
    },
    [getFingerprint, saveProgress]
  )

  const handleDocumentLoad = useCallback(
    (instance: StratumAppInstance) => {
      const docFingerprint = getFingerprint(instance.provider.pdfDocument)
      if (!docFingerprint) {
        return
      }
      loadProgress(docFingerprint).then((savedPage) => {
        if (savedPage !== null && savedPage !== undefined) {
          const validPage = instance.getValidPage(savedPage)
          instance.currentPageNumber = validPage
          setCurrentPage(validPage)
          instance.gotoPage(validPage)
        }
      })
    },
    [getFingerprint, loadProgress]
  )

  // Synchronize container background color directly to bypass React inline-style warning
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.style.backgroundColor = options.backgroundColor
    }
  }, [containerRef, options.backgroundColor])

  // Main initialization effect
  useEffect(() => {
    setOutline(null)
    if (!containerRef.current || !source) {
      setIsReady(false)
      setApp(null)
      appRef.current = null
      syncZoomState(null)
      return
    }

    if (source instanceof File && !fileData) {
      // Wait for fileData to be loaded asynchronously
      return
    }

    const activeStratum = (typeof window !== "undefined" && (window as any).STRATUM) || STRATUM
    const jQuery = (activeStratum?.jQuery || (typeof window !== "undefined" ? (window as any).jQuery : null)) as (el: unknown) => {
      dearviewer?: (opts: Record<string, unknown>) => StratumAppInstance
    }
    if (!activeStratum || !jQuery) {
      console.error("Stratum engine or jQuery not loaded")
      return
    }

    setLoading(true)
    cleanupSourceUrl()

    let active = true
    let resolvedSource = ""
    let pdfParameters: Record<string, unknown> = { verbosity: 0 }

    if (typeof source === "string") {
      resolvedSource = source
    } else if (fileData) {
      resolvedSource = source.name
      // Slice fileData to pass a copied buffer, preventing the original array from being detached on re-renders
      pdfParameters = { ...pdfParameters, data: fileData.slice(0) }
    }

    // Configure static defaults based on user settings
    activeStratum.defaults.enableDebugLog = options.enableDebugLog
    activeStratum.defaults.mockupMode = options.mockupMode
    activeStratum.defaults.cachePDFTexture = options.mockupMode
    activeStratum.defaults.instantTextureProcess = options.mockupMode
    activeStratum.defaults.texturePowerOfTwo = options.texturePowerOfTwo
    activeStratum.defaults.restrictOrbitControl = options.restrictOrbitControl
    activeStratum.defaults.pageSize = options.pageSize
    activeStratum.defaults.pageScale = options.pageScale
    activeStratum.defaults.pageRotation = options.pageRotation
    activeStratum.defaults.zoomRatio = options.zoomRatio
    activeStratum.defaults.duration = options.duration
    activeStratum.defaults.controlsPosition = "hidden"
    activeStratum.defaults.paddingLeft = options.paddingLeft
    activeStratum.defaults.paddingRight = options.paddingRight
    activeStratum.defaults.paddingTop = options.paddingTop
    activeStratum.defaults.paddingBottom = options.paddingBottom
    activeStratum.defaults.enableSound = options.enableSound
    activeStratum.defaults.canvasWillReadFrequently = true

    // Create container element
    const viewerElement = document.createElement("div")
    viewerElement.className = "w-full h-full"
    containerRef.current.innerHTML = ""
    containerRef.current.appendChild(viewerElement)

    const jqueryElement = jQuery(viewerElement)

    // Initialize application instance
    const appInstance = new activeStratum.Application({
      source: resolvedSource,
      element: jqueryElement,
      pdfjsWorkerSrc: pdfjsWorker,
      pdfParameters: pdfParameters,
      height: "100%",
      viewerType: options.viewerType.includes("flipbook")
        ? "flipbook"
        : options.viewerType,
      is3D: options.is3D,
      zoomRatio: options.zoomRatio,
      maxDPI: options.maxDPI,
      fakeZoom: options.fakeZoom,
      progressiveZoom: options.progressiveZoom,
      maxTextureSize: options.maxTextureSize,
      flexibility: options.flexibility,
      backgroundColor: options.backgroundColor,
      pageMode: options.pageMode,
      singlePageMode: options.bookletMode ? "booklet" : "zoom",
      readDirection:
        options.readDirection === "ltr"
          ? activeStratum.READ_DIRECTION.LTR
          : activeStratum.READ_DIRECTION.RTL,
      duration: options.duration,
      flipbook3DTiltAngleUp: options.flipbook3DTiltAngleUp,
      flipbook3DTiltAngleLeft: options.flipbook3DTiltAngleLeft,
      cover3DType: options.cover3DType,
      color3DCover: options.color3DCover,
      flipbookHardPages: options.flipbookHardPages,
      stackCount: options.stackCount,
      color3DSheets: options.color3DSheets,
      spiralColor: options.spiralColor,
      hasSpiral: options.hasSpiral,
      calendarMode: options.calendarMode,
      allControls: "",
      controlsPosition: "hidden",
      onDocumentLoad: (instance: StratumAppInstance) => {
        handleDocumentLoad(instance || appInstance)
      },
      onReady: (instance: StratumAppInstance) => {
        const active = instance || appInstance
        appRef.current = active
        setApp(active)
        setIsReady(true)
        setLoading(false)
        setPageCount(active.pageCount)
        setIsRTL(active.isRTL)
        syncZoomState(active)
        if (typeof active.getCurrentLabel === "function") {
          setCurrentPageLabel(String(active.getCurrentLabel()))
        }

        // Fetch PDF outline if available
        const pdfDoc = active.provider?.pdfDocument
        if (pdfDoc && isPDFDocumentProxy(pdfDoc)) {
          if (active) setPdfDocument(pdfDoc)
          pdfDoc
            .getOutline()
            .then((rawOutline) => {
              if (!active) return
              if (isPdfOutlineItemArray(rawOutline)) {
                resolvePdfOutline(pdfDoc, rawOutline)
                  .then((resolved) => {
                    if (active) setOutline(resolved)
                  })
                  .catch((err: Error) => {
                    console.error("Failed to resolve PDF outline:", err)
                  })
              } else {
                // Handle case where outline is null or empty
                if (active) setOutline(null)
              }
            })
            .catch((err: Error) => {
              console.error("Failed to get PDF outline:", err)
            })
        }
      },
      onPageChanged: (instance: StratumAppInstance) => {
        handlePageChanged(instance || appInstance)
      },
    })

    return () => {
      active = false
      if (appRef.current) {
        try {
          const jq = (
            window as unknown as {
              jQuery: (el: unknown) => { remove: () => void }
            }
          ).jQuery
          if (jq && viewerElement) {
            jq(viewerElement).remove()
          }
        } catch (e) {
          console.error("Cleanup error:", e)
        }
      }
      cleanupSourceUrl()
      setIsReady(false)
      setOutline(null)
      setPdfDocument(null)
      setApp(null)
      setIsRTL(false)
      appRef.current = null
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
    handleDocumentLoad,
    handlePageChanged,
    cleanupSourceUrl,
    containerRef,
    syncZoomState,
  ])

  // Synchronize dynamic parameters without full restart when possible
  useEffect(() => {
    const appInstance = appRef.current
    if (!appInstance || !isReady) return

    const is3DActive =
      options.is3D === true ||
      options.is3D === "true" ||
      options.is3D === "flat3D"

    // Update backdrop + background image styles
    if (appInstance.backGround) {
      const bgStyles: Record<string, string | number> = {
        backgroundColor: options.backgroundColor,
      }
      if (options.backgroundImage) {
        bgStyles["backgroundImage"] = `url(${options.backgroundImage})`
        bgStyles["backgroundRepeat"] =
          options.backGroundSize === "tile" ? "repeat" : "no-repeat"
        bgStyles["backgroundSize"] =
          options.backGroundSize === "tile"
            ? `${100 / (options.backGroundRepeat.x || 1)}% ${
                100 / (options.backGroundRepeat.y || 1)
              }%`
            : options.backGroundSize === "auto"
              ? "cover"
              : options.backGroundSize
        bgStyles["backgroundPosition"] = "center"
      } else {
        bgStyles["backgroundImage"] = ""
      }
      appInstance.backGround.css(bgStyles)
    }

    // Dynamic cover & sheets coloring
    if (appInstance.viewer) {
      if (is3DActive) {
        if (
          options.color3DCover &&
          typeof appInstance.viewer.setcolor3DCover === "function"
        ) {
          appInstance.viewer.setcolor3DCover(options.color3DCover)
        }

        if (options.color3DSheets && THREE) {
          const threeColor = new THREE.Color(options.color3DSheets)
          if (appInstance.viewer.rightSheets) {
            appInstance.viewer.rightSheets.setMatColor(options.color3DSheets)
          }
          if (appInstance.viewer.leftSheets) {
            appInstance.viewer.leftSheets.setMatColor(options.color3DSheets)
          }
          if (appInstance.viewer.sheets) {
            appInstance.viewer.sheets.forEach((sheet) => {
              sheet.matColor = threeColor
            })
          }
          appInstance.renderRequestStart()
        }

        // Spiral Color update
        if (options.spiralColor && THREE) {
          const spirals = (
            appInstance.viewer as unknown as {
              spirals?: { children: { material: { color: unknown } }[] }
            }
          ).spirals
          if (spirals && spirals.children) {
            const threeColor = new THREE.Color(options.spiralColor)
            spirals.children.forEach((spiral) => {
              spiral.material.color = threeColor
            })
            appInstance.renderRequestStart()
          }
        }
      }

      // Paper flexibility — flat3D locks flexibility=0; don't override it
      if (options.is3D !== "flat3D") {
        appInstance.viewer.flexibility = options.flexibility
        if (typeof appInstance.viewer.updateCSSLayer === "function") {
          appInstance.viewer.updateCSSLayer()
        }
        appInstance.viewer.refresh()
      }

    } // end if (appInstance.viewer)

    // Sync read direction dynamically
    const activeStratum = (typeof window !== "undefined" && (window as any).STRATUM) || STRATUM
    if (activeStratum) {
      const readDir =
        options.readDirection === "ltr"
          ? activeStratum.READ_DIRECTION.LTR
          : activeStratum.READ_DIRECTION.RTL
      if (appInstance.options.readDirection !== readDir) {
        appInstance.options.readDirection = readDir
        appInstance.isRTL = options.readDirection === "rtl"
        setIsRTL(appInstance.isRTL)
      }
    }

    // Sync pageMode & bookletMode dynamically
    const singleMode = options.bookletMode ? "booklet" : "zoom"
    if (
      appInstance.options.pageMode !== options.pageMode ||
      appInstance.options.singlePageMode !== singleMode
    ) {
      appInstance.options.pageMode = options.pageMode
      appInstance.options.singlePageMode = singleMode
    }

    // Numerical params — tilt angles are irrelevant for flat3D (locked to 0 by constructor)
    appInstance.options.zoomRatio = options.zoomRatio
    appInstance.options.duration = options.duration
    if (options.is3D !== "flat3D") {
      appInstance.options.flipbook3DTiltAngleUp = options.flipbook3DTiltAngleUp
      appInstance.options.flipbook3DTiltAngleLeft = options.flipbook3DTiltAngleLeft
    }

    // Sync padding dynamically
    if (appInstance.options) {
      appInstance.options.paddingLeft = options.paddingLeft
      appInstance.options.paddingRight = options.paddingRight
      appInstance.options.paddingTop = options.paddingTop
      appInstance.options.paddingBottom = options.paddingBottom
      // Sync sound
      ;(appInstance as unknown as { viewer?: { soundOn?: boolean } }).viewer &&
        ((appInstance as unknown as { viewer: { soundOn: boolean } }).viewer.soundOn =
          options.enableSound)
    }

    if (appInstance.viewer) {
      appInstance.resize()
    }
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

  // Sync scene mockup parameters if mockup mode is active
  useEffect(() => {
    const appInstance = appRef.current
    if (
      !appInstance ||
      !isReady ||
      !appInstance.viewer ||
      !appInstance.viewer.stage ||
      !options.mockupMode
    )
      return

    const stage = appInstance.viewer.stage
    const camera = appInstance.viewer.camera
    const pageN = appInstance.currentPageNumber

    // Apply rotation
    stage.canvas[0].style.transform = `rotate(${options.pageRotation}deg)`

    // Rotate stage scene
    const stageR = (stage as unknown as { rotation: { x: number; z: number } })
      .rotation
    const stageP = (stage as unknown as { position: { x: number; y: number } })
      .position

    if (stageR) {
      stageR.x = (-options.sceneR.y * Math.PI) / 180
      stageR.z = (-options.sceneR.x * Math.PI) / 180
    }

    if (stageP) {
      stageP.x = options.sceneP.x
      stageP.y = options.sceneP.y
    }

    if (camera && camera.position) {
      camera.position.z = options.cameraZ.y
    }

    // Retrieve sheets bend angles
    try {
      const p1 = appInstance.viewer.getPageByNumber(pageN - 2)?.sheet
      const p2 = appInstance.viewer.getPageByNumber(pageN)?.sheet
      const p3 = appInstance.viewer.getPageByNumber(pageN + 2)?.sheet

      if (p1) {
        p1.sheetAngle = options.page1.x
        p1.curveAngle = options.page1.y
        p1.updateAngle()
      }
      if (p2) {
        p2.sheetAngle = options.page2.x
        p2.curveAngle = options.page2.y
        p2.updateAngle()
      }
      if (p3) {
        p3.sheetAngle = options.page3.x
        p3.curveAngle = options.page3.y
        p3.updateAngle()
      }
    } catch (e) {
      // Occurs if pages are out of bounds or not loaded
    }

    appInstance.viewer.stage.render()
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

  // Screenshot capture action
  const takeScreenshot = useCallback(() => {
    const appInstance = appRef.current
    if (!appInstance || !appInstance.viewer || !appInstance.viewer.stage) return

    appInstance.viewer.stage.render()
    const canvas = appInstance.viewer.stage.canvas?.[0]
    if (!canvas) return

    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `stratum-snapshot-${Date.now()}.png`
      link.click()
      URL.revokeObjectURL(url)
    }, "image/png")
  }, [])

  // Bind keyboard shortcuts (Alt+Q for snapshot, Alt+R for record)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === "q") {
        e.preventDefault()
        takeScreenshot()
      } else if (e.altKey && e.key.toLowerCase() === "r") {
        e.preventDefault()
        startRecording(appRef.current)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [takeScreenshot, startRecording])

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
    forceRedraw: () => {
      if (appRef.current?.viewer) {
        appRef.current.resize()
        appRef.current.viewer.refresh()
      }
    },
    gotoPage: (page: number) => appRef.current?.gotoPage(page),
    gotoPageLabel: (label: string) => {
      const inst = appRef.current as unknown as { gotoPageLabel?: (l: string) => void }
      if (typeof inst?.gotoPageLabel === "function") inst.gotoPageLabel(label)
    },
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
