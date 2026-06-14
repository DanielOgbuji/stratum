import type {
  PDFDocumentOutlineSource,
  PDFOutlineItem,
  ResolvedOutlineItem,
} from "~/lib/pdf-outline"

export type { PDFOutlineItem, ResolvedOutlineItem } from "~/lib/pdf-outline"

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
  controlsPosition: string
  paddingLeft: number
  paddingRight: number
  paddingTop: number
  paddingBottom: number
  enableSound: boolean
  enableAnnotation: boolean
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
  duration: 600,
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
  paddingLeft: 40,
  paddingRight: 40,
  paddingTop: 40,
  paddingBottom: 40,
  enableSound: true,
  enableAnnotation: true,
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
  getTextContent: () => Promise<{ items: { str?: string }[] }>
}

export interface PDFDocumentProxy extends PDFDocumentOutlineSource {
  getOutline: () => Promise<PDFOutlineItem[] | null>
  getPage: (pageNumber: number) => Promise<PDFPageProxy>
  numPages: number
  fingerprints?: string[]
  fingerprint?: string
}

export type RecordingStatus = "idle" | "preparing" | "recording" | "finished"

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
