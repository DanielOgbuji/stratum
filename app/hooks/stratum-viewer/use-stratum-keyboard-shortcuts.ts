import * as React from "react"
import type { StratumAppInstance } from "~/hooks/stratum-viewer/types"

interface UseStratumKeyboardShortcutsParams {
  appRef: React.RefObject<StratumAppInstance | null>
  onScreenshot: () => void
  onStartRecording: (appInstance: StratumAppInstance | null) => void
}

export function useStratumKeyboardShortcuts({
  appRef,
  onScreenshot,
  onStartRecording,
}: UseStratumKeyboardShortcutsParams) {
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && event.key.toLowerCase() === "q") {
        event.preventDefault()
        onScreenshot()
        return
      }

      if (event.altKey && event.key.toLowerCase() === "r") {
        event.preventDefault()
        onStartRecording(appRef.current)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [appRef, onScreenshot, onStartRecording])
}
