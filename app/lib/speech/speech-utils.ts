export function selectPreferredVoice(
  voices: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | undefined {
  return (
    voices.find(
      (v) => v.lang.startsWith("en") && v.name.toLowerCase().includes("natural")
    ) ??
    voices.find(
      (v) => v.lang.startsWith("en") && v.name.toLowerCase().includes("google")
    ) ??
    voices.find(
      (v) => v.lang.startsWith("en") && v.name.toLowerCase().includes("microsoft")
    ) ??
    voices.find((v) => v.lang.startsWith("en"))
  )
}

export interface AudioProgressOptions {
  audio: HTMLAudioElement
  textLength: number
  requestId: number
  getRequestId: () => number
  onProgress?: (index: number) => void
  timerRef: { current: number | null }
}

export function setupAudioProgress(options: AudioProgressOptions): void {
  const { audio, textLength, requestId, getRequestId, onProgress, timerRef } = options
  audio.preload = "auto"

  const updateProgress = () => {
    if (audio.duration && requestId === getRequestId()) {
      const index = Math.floor((audio.currentTime / audio.duration) * textLength)
      onProgress?.(index)
    }
  }

  audio.onplay = () => {
    timerRef.current ??= window.setInterval(updateProgress, 50)
  }

  const stopTimer = () => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  audio.onpause = stopTimer
  audio.onended = stopTimer
  audio.onerror = stopTimer
  audio.ontimeupdate = updateProgress
}

export function cleanupSpeech(audioRef: { current: HTMLAudioElement | null }): void {
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel()
  }
  if (audioRef.current) {
    audioRef.current.pause()
    audioRef.current = null
  }
}
