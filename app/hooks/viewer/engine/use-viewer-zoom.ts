import { useCallback, useState } from "react"
import type { StratumAppInstance } from "~/hooks/viewer/engine/types"

export function useViewerZoom() {
  const [zoomValue, setZoomValue] = useState(1)
  const [zoomBounds, setZoomBounds] = useState({ min: 1, max: 1 })

  const syncZoomState = useCallback((instance?: StratumAppInstance | null) => {
    const activeApp = instance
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

  return {
    zoomValue,
    zoomBounds,
    canZoomIn: zoomValue < zoomBounds.max,
    canZoomOut: zoomValue > zoomBounds.min,
    syncZoomState,
  }
}
