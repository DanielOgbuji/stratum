import * as React from "react"
import { useAutoPlay } from "~/hooks/use-autoplay"

interface UseViewerToolbarParams {
  onNextPage: () => void
}

export function useViewerToolbar({ onNextPage }: UseViewerToolbarParams) {
  const { isPlaying, toggleAutoPlay } = useAutoPlay(onNextPage)

  const toggleFullscreen = React.useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((error: Error) => {
        console.error(`Fullscreen error: ${error.message}`)
      })
      return
    }

    document.exitFullscreen()
  }, [])

  return { isPlaying, toggleAutoPlay, toggleFullscreen }
}
