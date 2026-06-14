import * as React from "react"

const AUTOPLAY_INTERVAL_MS = 3500

interface AutoPlayResult {
  isPlaying: boolean
  toggleAutoPlay: () => void
}

export function useAutoPlay(onNextPage: () => void): AutoPlayResult {
  const [isPlaying, setIsPlaying] = React.useState(false)
  const playTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(null)
  const onNextPageRef = React.useRef(onNextPage)

  React.useEffect(() => {
    onNextPageRef.current = onNextPage
  }, [onNextPage])

  const stop = React.useCallback(() => {
    if (playTimerRef.current) {
      clearInterval(playTimerRef.current)
      playTimerRef.current = null
    }
    setIsPlaying(false)
  }, [])

  const start = React.useCallback(() => {
    if (playTimerRef.current) return
    setIsPlaying(true)
    playTimerRef.current = setInterval(() => {
      onNextPageRef.current()
    }, AUTOPLAY_INTERVAL_MS)
  }, [])

  const toggle = React.useCallback(() => {
    if (playTimerRef.current) stop()
    else start()
  }, [start, stop])

  React.useEffect(() => stop, [stop])

  return { isPlaying, toggleAutoPlay: toggle }
}
