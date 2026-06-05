import type { StratumAppInstance } from "~/hooks/stratum-viewer/types"

export function forceStratumRedraw(appInstance: StratumAppInstance | null) {
  if (appInstance?.viewer) {
    appInstance.resize()
    appInstance.viewer.refresh()
  }
}

export function takeStratumScreenshot(appInstance: StratumAppInstance | null) {
  if (!appInstance?.viewer?.stage) return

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
}

export function gotoPageLabel(
  appInstance: StratumAppInstance | null,
  label: string
) {
  const withLabelNavigation = appInstance as unknown as {
    gotoPageLabel?: (label: string) => void
  }

  if (typeof withLabelNavigation?.gotoPageLabel === "function") {
    withLabelNavigation.gotoPageLabel(label)
  }
}
