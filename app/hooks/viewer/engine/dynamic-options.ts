import { STRATUM as _STRATUM, THREE as _THREE } from "~/lib/stratum-engine-wrapper"
import type {
  StratumAppInstance,
  StratumEngine,
  StratumViewer,
  ViewerOptions,
} from "~/hooks/viewer/engine/types"

const STRATUM = _STRATUM as unknown as StratumEngine | null
const THREE = _THREE as unknown as { Color: new (color: string | number) => unknown; PCFShadowMap: number } | null

interface SyncDynamicViewerOptionsParams {
  appInstance: StratumAppInstance
  options: ViewerOptions
  setIsRTL: (isRTL: boolean) => void
  backgroundColor: string
}

type StageWithMockupControls = StratumViewer["stage"] & {
  rotation?: { x: number; z: number }
  position?: { x: number; y: number }
}

interface ViewerWithSpirals extends StratumViewer {
  spirals?: { children: { material: { color: unknown } }[] }
  soundOn?: boolean
}

export function syncDynamicViewerOptions({
  appInstance,
  options,
  setIsRTL,
  backgroundColor,
}: SyncDynamicViewerOptionsParams) {
  const is3DActive =
    options.is3D === true ||
    options.is3D === "true" ||
    options.is3D === "flat3D"

  syncBackdrop(appInstance, options, backgroundColor)

  if (appInstance.viewer) {
    if (is3DActive) {
      syncCoverColor(appInstance, options)
      syncSheetsColor(appInstance, options)
      syncSpiralColor(appInstance, options)
    }

    syncFlexibility(appInstance, options)
  }

  syncReadDirection(appInstance, options, setIsRTL)
  syncPageMode(appInstance, options)
  syncNumericOptions(appInstance, options)
  syncPaddingAndSound(appInstance, options)

  if (appInstance.viewer) {
    appInstance.resize()
  }
}

export function syncMockupModeOptions(
  appInstance: StratumAppInstance,
  options: ViewerOptions
) {
  if (!appInstance.viewer?.stage || !options.mockupMode) {
    return
  }

  const stage = appInstance.viewer.stage as StageWithMockupControls
  const camera = appInstance.viewer.camera
  const pageNumber = appInstance.currentPageNumber

  stage.canvas[0].style.transform = `rotate(${options.pageRotation}deg)`

  if (stage.rotation) {
    stage.rotation.x = (-options.sceneR.y * Math.PI) / 180
    stage.rotation.z = (-options.sceneR.x * Math.PI) / 180
  }

  if (stage.position) {
    stage.position.x = options.sceneP.x
    stage.position.y = options.sceneP.y
  }

  if (camera?.position) {
    camera.position.z = options.cameraZ.y
  }

  syncMockupPageBends(appInstance, options, pageNumber)
  appInstance.viewer.stage.render()
}

function syncBackdrop(appInstance: StratumAppInstance, options: ViewerOptions, backgroundColor: string) {
  if (!appInstance.backGround) {
    return
  }

  const backgroundStyles: Record<string, string | number> = {
    backgroundColor,
  }

  if (options.backgroundImage) {
    backgroundStyles.backgroundImage = `url(${options.backgroundImage})`
    backgroundStyles.backgroundRepeat =
      options.backGroundSize === "tile" ? "repeat" : "no-repeat"
    backgroundStyles.backgroundSize = resolveBackgroundSize(options)
    backgroundStyles.backgroundPosition = "center"
  } else {
    backgroundStyles.backgroundImage = ""
  }

  appInstance.backGround.css(backgroundStyles)
}

function resolveBackgroundSize(options: ViewerOptions) {
  if (options.backGroundSize !== "tile") {
    return options.backGroundSize === "auto" ? "cover" : options.backGroundSize
  }

  return `${100 / (options.backGroundRepeat.x || 1)}% ${
    100 / (options.backGroundRepeat.y || 1)
  }%`
}

function syncCoverColor(
  appInstance: StratumAppInstance,
  options: ViewerOptions
) {
  if (
    options.color3DCover &&
    /^#[0-9a-fA-F]{3,8}$/.test(options.color3DCover) &&
    typeof appInstance.viewer.setcolor3DCover === "function"
  ) {
    appInstance.viewer.setcolor3DCover(options.color3DCover)
  }
}

function syncSheetsColor(
  appInstance: StratumAppInstance,
  options: ViewerOptions
) {
  if (!options.color3DSheets || !/^#[0-9a-fA-F]{3,8}$/.test(options.color3DSheets) || !THREE) {
    return
  }

  const threeColor = new THREE.Color(options.color3DSheets)

  appInstance.viewer.rightSheets?.setMatColor(options.color3DSheets)
  appInstance.viewer.leftSheets?.setMatColor(options.color3DSheets)
  if (appInstance.viewer.sheets) for (const sheet of appInstance.viewer.sheets) {
    sheet.matColor = threeColor
  }
  appInstance.renderRequestStart()
}

function syncSpiralColor(
  appInstance: StratumAppInstance,
  options: ViewerOptions
) {
  if (!options.spiralColor || !/^#[0-9a-fA-F]{3,8}$/.test(options.spiralColor) || !THREE) {
    return
  }

  const spirals = (appInstance.viewer as ViewerWithSpirals).spirals
  if (!spirals?.children) {
    return
  }

  const threeColor = new THREE.Color(options.spiralColor)
  for (const spiral of spirals.children) {
    spiral.material.color = threeColor
  }
  appInstance.renderRequestStart()
}

function syncFlexibility(
  appInstance: StratumAppInstance,
  options: ViewerOptions
) {
  if (options.is3D === "flat3D") {
    return
  }

  appInstance.viewer.flexibility = options.flexibility
  appInstance.viewer.updateCSSLayer?.()
  appInstance.viewer.refresh()
}

function syncReadDirection(
  appInstance: StratumAppInstance,
  options: ViewerOptions,
  setIsRTL: (isRTL: boolean) => void
) {
  const activeStratum =
    (typeof window !== "undefined" && window.STRATUM) ?? STRATUM
  if (!activeStratum) {
    return
  }

  const readDirection =
    options.readDirection === "ltr"
      ? activeStratum.READ_DIRECTION.LTR
      : activeStratum.READ_DIRECTION.RTL

  if (appInstance.options.readDirection !== readDirection) {
    appInstance.options.readDirection = readDirection
    appInstance.isRTL = options.readDirection === "rtl"
    setIsRTL(appInstance.isRTL)
  }
}

function syncPageMode(appInstance: StratumAppInstance, options: ViewerOptions) {
  const singleMode = options.bookletMode ? "booklet" : "zoom"

  if (
    appInstance.options.pageMode !== options.pageMode ||
    appInstance.options.singlePageMode !== singleMode
  ) {
    appInstance.options.pageMode = options.pageMode
    appInstance.options.singlePageMode = singleMode
  }
}

function syncNumericOptions(
  appInstance: StratumAppInstance,
  options: ViewerOptions
) {
  appInstance.options.zoomRatio = options.zoomRatio
  appInstance.options.duration = options.duration

  if (options.is3D !== "flat3D") {
    appInstance.options.flipbook3DTiltAngleUp = options.flipbook3DTiltAngleUp
    appInstance.options.flipbook3DTiltAngleLeft =
      options.flipbook3DTiltAngleLeft
  }
}

function syncPaddingAndSound(
  appInstance: StratumAppInstance,
  options: ViewerOptions
) {
  appInstance.options.paddingLeft = options.paddingLeft
  appInstance.options.paddingRight = options.paddingRight
  appInstance.options.paddingTop = options.paddingTop
  appInstance.options.paddingBottom = options.paddingBottom

  const viewer = appInstance.viewer as ViewerWithSpirals
  if (viewer) {
    viewer.soundOn = options.enableSound
  }
}

function syncMockupPageBends(
  appInstance: StratumAppInstance,
  options: ViewerOptions,
  pageNumber: number
) {
  try {
    const page1 = appInstance.viewer.getPageByNumber(pageNumber - 2)?.sheet
    const page2 = appInstance.viewer.getPageByNumber(pageNumber)?.sheet
    const page3 = appInstance.viewer.getPageByNumber(pageNumber + 2)?.sheet

    if (page1) {
      page1.sheetAngle = options.page1.x
      page1.curveAngle = options.page1.y
      page1.updateAngle()
    }

    if (page2) {
      page2.sheetAngle = options.page2.x
      page2.curveAngle = options.page2.y
      page2.updateAngle()
    }

    if (page3) {
      page3.sheetAngle = options.page3.x
      page3.curveAngle = options.page3.y
      page3.updateAngle()
    }
  } catch {
    // Pages can be out of bounds or unavailable during early engine renders.
  }
}
