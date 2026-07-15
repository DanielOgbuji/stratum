import { useEffect } from "react"
import {
  syncDynamicViewerOptions,
  syncMockupModeOptions,
} from "~/hooks/viewer/engine/dynamic-options"
import type { StratumAppInstance, ViewerOptions } from "~/hooks/viewer/engine/types"

interface UseOptionsSyncParams {
  isReady: boolean
  appRef: React.RefObject<StratumAppInstance | null>
  options: ViewerOptions
  backgroundColor: string
  currentPage: number
  setIsRTL: (isRTL: boolean) => void
}

export function useOptionsSync({
  isReady,
  appRef,
  options,
  backgroundColor,
  currentPage,
  setIsRTL,
}: UseOptionsSyncParams) {
  useEffect(() => {
    const appInstance = appRef.current
    if (!appInstance || !isReady) return

    syncDynamicViewerOptions({ appInstance, options, setIsRTL, backgroundColor })
  }, [
    isReady,
    backgroundColor,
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
    setIsRTL,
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
    options,
    appRef,
  ])
}
