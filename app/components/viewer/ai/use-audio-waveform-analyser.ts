import { useEffect, useCallback, useRef } from "react"

export function useAudioWaveformAnalyser(isActive: boolean) {
  const animationRef = useRef<number | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const waveContainerRef = useRef<HTMLDivElement | null>(null)

  const stopAnalysis = useCallback(() => {
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close().catch((error) => console.error("Error closing AudioContext:", error))
      audioContextRef.current = null
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop()
      streamRef.current = null
    }
    if (waveContainerRef.current) {
      const bars = waveContainerRef.current.children
      for (const bar of bars) {
        if (bar instanceof HTMLElement) bar.style.transform = "scaleY(0.25)"
      }
    }
  }, [])

  useEffect(() => {
    if (!isActive) { stopAnalysis(); return }
    let active = true
    async function startAnalysis() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        if (!active) {
          for (const track of stream.getTracks()) track.stop()
          return
        }
        streamRef.current = stream
        const w = globalThis as unknown as Record<string, unknown>
        const AudioContextClass = (w.AudioContext ?? w.webkitAudioContext) as typeof AudioContext
        const audioContext = new AudioContextClass()
        audioContextRef.current = audioContext
        const source = audioContext.createMediaStreamSource(stream)
        const analyser = audioContext.createAnalyser()
        analyser.fftSize = 32
        source.connect(analyser)
        const bufferLength = analyser.frequencyBinCount
        const dataArray = new Uint8Array(bufferLength)
        const draw = () => {
          if (!active) return
          animationRef.current = requestAnimationFrame(draw)
          analyser.getByteFrequencyData(dataArray)
          if (waveContainerRef.current) {
            const bars = waveContainerRef.current.children
            const barCount = bars.length
            const centerIdx = (barCount - 1) / 2
            for (let i = 0; i < barCount; i++) {
              const distanceFromCenter = Math.abs(i - centerIdx)
              const dataIndex = Math.min(
                Math.floor((distanceFromCenter / centerIdx) * (bufferLength / 1.5)),
                bufferLength - 1
              )
              const rawVal = dataArray[dataIndex] || 0
              const scale = 0.15 + (rawVal / 255) * 0.85
              const bar = bars[i] as HTMLSpanElement
              if (bar) bar.style.transform = `scaleY(${scale})`
            }
          }
        }
        draw()
      } catch (error) {
        console.warn("Audio analyser failed to start:", error)
        if (waveContainerRef.current) {
          const bars = Array.from(waveContainerRef.current.children)
          for (const [i, bar] of bars.entries()) {
            const el = bar as HTMLSpanElement
            if (el) {
              el.style.animation = `soundwave 0.8s ease-in-out infinite`
              el.style.animationDelay = `${i * 0.15}s`
            }
          }
        }
      }
    }
    void startAnalysis()
    return () => { active = false; stopAnalysis() }
  }, [isActive, stopAnalysis])

  return { waveContainerRef }
}
