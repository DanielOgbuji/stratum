import { useEffect, useRef, useCallback } from "react"

export function useAudioAnalyser(isActive: boolean) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const animationRef = useRef<number | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const stopAnalysis = useCallback(() => {
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close().catch((e) => console.error("Error closing AudioContext:", e))
      audioContextRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }

    // Reset bar scales to minimum
    if (containerRef.current) {
      const bars = containerRef.current.children
      for (let i = 0; i < bars.length; i++) {
        const bar = bars[i] as HTMLSpanElement
        if (bar) {
          bar.style.transform = "scaleY(0.25)"
        }
      }
    }
  }, [])

  useEffect(() => {
    if (!isActive) {
      stopAnalysis()
      return
    }

    let active = true

    async function startAnalysis() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        if (!active) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream

        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
        const audioContext = new AudioContextClass()
        audioContextRef.current = audioContext

        const source = audioContext.createMediaStreamSource(stream)
        const analyser = audioContext.createAnalyser()
        
        // Small FFT size for raw volume/frequency bands
        analyser.fftSize = 32
        source.connect(analyser)

        const bufferLength = analyser.frequencyBinCount
        const dataArray = new Uint8Array(bufferLength)

        const draw = () => {
          if (!active) return
          animationRef.current = requestAnimationFrame(draw)

          analyser.getByteFrequencyData(dataArray)

          if (containerRef.current) {
            const bars = containerRef.current.children
            const barCount = bars.length
            
            const centerIdx = (barCount - 1) / 2
            for (let i = 0; i < barCount; i++) {
              // Symmetrical mapping: Low voice frequencies in center, high noise on outer edges
              const distanceFromCenter = Math.abs(i - centerIdx)
              const dataIndex = Math.min(
                Math.floor((distanceFromCenter / centerIdx) * (bufferLength / 1.5)),
                bufferLength - 1
              )
              const rawVal = dataArray[dataIndex] || 0
              
              // Map 0-255 to 0.15 - 1.0 scale
              let scale = 0.15 + (rawVal / 255) * 0.85
              
              const bar = bars[i] as HTMLSpanElement
              if (bar) {
                bar.style.transform = `scaleY(${scale})`
              }
            }
          }
        }

        draw()
      } catch (error) {
        console.warn("Audio analyser failed to start:", error)
        // Fallback to css animation if mic blocked
        if (containerRef.current) {
          const bars = containerRef.current.children
          for (let i = 0; i < bars.length; i++) {
            const bar = bars[i] as HTMLSpanElement
            if (bar) {
              bar.style.animation = `soundwave 0.8s ease-in-out infinite`
              bar.style.animationDelay = `${i * 0.15}s`
            }
          }
        }
      }
    }

    startAnalysis()

    return () => {
      active = false
      stopAnalysis()
    }
  }, [isActive, stopAnalysis])

  return containerRef
}
