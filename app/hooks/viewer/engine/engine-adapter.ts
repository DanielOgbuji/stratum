import { STRATUM, pdfjsWorker } from "~/lib/stratum-engine-wrapper"
import type {
  StratumAppInstance,
  StratumEngine,
  ViewerOptions,
} from "~/hooks/viewer/engine/types"

type JQueryFactory = (element: unknown) => unknown

interface ResolveViewerSourceResult {
  resolvedSource: string
  pdfParameters: Record<string, unknown>
}

interface BuildApplicationOptionsParams {
  engine: StratumEngine
  jqueryElement: unknown
  source: string
  pdfParameters: Record<string, unknown>
  options: ViewerOptions
  onDocumentLoad: (instance: StratumAppInstance) => void
  onReady: (instance: StratumAppInstance) => void
  onPageChanged: (instance: StratumAppInstance) => void
}

export function getActiveStratumEngine() {
  return (typeof window !== "undefined" && window.STRATUM) || STRATUM
}

export function getStratumJQuery(engine: StratumEngine | undefined) {
  return (engine?.jQuery ||
    (typeof window !== "undefined"
      ? window.jQuery
      : null)) as JQueryFactory | null
}

export function configureStratumDefaults(
  engine: StratumEngine,
  options: ViewerOptions
) {
  engine.defaults.enableDebugLog = options.enableDebugLog
  engine.defaults.mockupMode = options.mockupMode
  engine.defaults.cachePDFTexture = options.mockupMode
  engine.defaults.instantTextureProcess = options.mockupMode
  engine.defaults.texturePowerOfTwo = options.texturePowerOfTwo
  engine.defaults.restrictOrbitControl = options.restrictOrbitControl
  engine.defaults.pageSize = options.pageSize
  engine.defaults.pageScale = options.pageScale
  engine.defaults.pageRotation = options.pageRotation
  engine.defaults.zoomRatio = options.zoomRatio
  engine.defaults.duration = options.duration
  engine.defaults.controlsPosition = "hidden"
  engine.defaults.paddingLeft = options.paddingLeft
  engine.defaults.paddingRight = options.paddingRight
  engine.defaults.paddingTop = options.paddingTop
  engine.defaults.paddingBottom = options.paddingBottom
  engine.defaults.enableSound = options.enableSound
  engine.defaults.enableAnnotation = options.enableAnnotation
  engine.defaults.enableAutoLinks = true
  engine.defaults.showSearchControl = true
  engine.defaults.canvasWillReadFrequently = true
}

export function resolveViewerSource(
  source: string | File,
  fileData: Uint8Array | null
): ResolveViewerSourceResult | null {
  const pdfParameters: Record<string, unknown> = { verbosity: 0 }

  if (typeof source === "string") {
    return { resolvedSource: source, pdfParameters }
  }

  if (!fileData) {
    return null
  }

  return {
    resolvedSource: source.name,
    pdfParameters: { ...pdfParameters, data: fileData.slice(0) },
  }
}

export function createViewerElement(container: HTMLDivElement) {
  const viewerElement = document.createElement("div")
  viewerElement.className = "w-full h-full"
  container.innerHTML = ""
  container.appendChild(viewerElement)
  return viewerElement
}

export function removeViewerElement(viewerElement: HTMLDivElement) {
  try {
    const jQuery = getStratumJQuery(getActiveStratumEngine()) as
      | ((element: unknown) => { remove: () => void })
      | null

    if (jQuery) {
      jQuery(viewerElement).remove()
    }
  } catch (error) {
    console.error("Cleanup error:", error)
  }
}

export function buildApplicationOptions({
  engine,
  jqueryElement,
  source,
  pdfParameters,
  options,
  onDocumentLoad,
  onReady,
  onPageChanged,
}: BuildApplicationOptionsParams): Record<string, unknown> {
  return {
    source,
    element: jqueryElement,
    pdfjsWorkerSrc: pdfjsWorker,
    pdfParameters,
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
        ? engine.READ_DIRECTION.LTR
        : engine.READ_DIRECTION.RTL,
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
    enableAnnotation: options.enableAnnotation,
    enableAutoLinks: true,
    showSearchControl: true,
    onDocumentLoad,
    onReady,
    onPageChanged,
  }
}
