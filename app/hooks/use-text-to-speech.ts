import { useCallback } from "react"
import {
  preloadQueue,
  preload,
  addWavHeaderHelper,
  cleanSpeechText,
  resolveCachedAudio,
  storeCachedAudio,
  invalidateCachedAudio,
  synthesizeSpeechWithGemini,
} from "~/lib/speech/speech-engine"
import { setupAudioProgress } from "~/lib/speech/speech-utils"
import { useSpeechEngine, type UseSpeechEngineOptions } from "./use-speech-engine"

export type { UseSpeechEngineOptions as UseTextToSpeechOptions }

export function useTextToSpeech(options?: UseSpeechEngineOptions) {
  const engine = useSpeechEngine(options)

  const speak = useCallback(
    async (text: string) => {
      if (engine.speakingTextRef.current === text) {
        engine.stopSpeaking()
        return
      }

      engine.stopSpeaking()

      const cleanText = cleanSpeechText(text)
      if (!cleanText) return

      engine.setIsSpeakingLoading(true)
      engine.setSpeakingText(text)

      const queueIdx = preloadQueue.indexOf(cleanText)
      if (queueIdx !== -1) {
        preloadQueue.splice(queueIdx, 1)
      }

      // eslint-disable-next-line react-compiler/react-compiler -- mutating a ref is the standard React pattern
      const currentRequestId = ++engine.speakRequestRef.current
      engine.speakRequestRef.current = currentRequestId

      const clearStates = () => {
        if (currentRequestId === engine.speakRequestRef.current) {
          engine.stopSpeaking()
        }
      }

      const setupGeminiAudio = (audio: HTMLAudioElement) => {
        engine.audioRef.current = audio
        setupAudioProgress({
          audio,
          textLength: cleanText.length,
          requestId: currentRequestId,
          getRequestId: () => engine.speakRequestRef.current,
          timerRef: engine.progressTimerRef,
          onProgress: (index) => engine.setSpeakingCharIndex(index),
        })
      }

      const cached = await resolveCachedAudio(cleanText)
      if (cached && currentRequestId === engine.speakRequestRef.current) {
        const audio = new Audio(cached.url)
        setupGeminiAudio(audio)

        const ok = await new Promise<boolean>((resolve) => {
          audio.onplay = () => {
            engine.setIsSpeakingLoading(false)
            engine.setIsSpeaking(true)
          }
          audio.onended = () => {
            if (engine.progressTimerRef.current !== null) {
              clearInterval(engine.progressTimerRef.current)
              engine.progressTimerRef.current = null
            }
            engine.audioRef.current = null
            engine.setIsSpeaking(false)
            clearStates()
            if (options?.onSpeakEnd) options.onSpeakEnd()
            resolve(true)
          }
          audio.onerror = () => {
            engine.setIsSpeakingLoading(false)
            engine.setIsSpeaking(false)
            clearStates()
            resolve(false)
          }
          audio.play().catch((error: unknown) => {
            if (error instanceof Error && error.name !== "AbortError") {
              engine.setIsSpeakingLoading(false)
              engine.setIsSpeaking(false)
              clearStates()
            }
            resolve(false)
          })
        })

        if (ok) return
        console.warn("Cached audio playback failed, retrying with Gemini synthesis")
        await invalidateCachedAudio(cleanText)
      }

      try {
        const base64Audio = await synthesizeSpeechWithGemini(cleanText)
        if (currentRequestId !== engine.speakRequestRef.current) return

        const wavBytes = addWavHeaderHelper(base64Audio)
        const blob = new Blob([wavBytes.buffer as ArrayBuffer], { type: "audio/wav" })
        const audioUrl = await storeCachedAudio(cleanText, blob)

        const audio = new Audio(audioUrl)
        setupGeminiAudio(audio)

        audio.onplay = () => {
          engine.setIsSpeakingLoading(false)
          engine.setIsSpeaking(true)
        }

        audio.onended = () => {
          if (engine.progressTimerRef.current !== null) {
            clearInterval(engine.progressTimerRef.current)
            engine.progressTimerRef.current = null
          }
          engine.audioRef.current = null
          engine.setIsSpeaking(false)
          clearStates()
          if (options?.onSpeakEnd) options.onSpeakEnd()
        }

        audio.onerror = () => {
          console.warn("Gemini audio playback error, falling back to local speech synthesis")
          engine.setIsSpeakingLoading(false)
          engine.setIsSpeaking(false)
          clearStates()
          engine.speakLocal(cleanText, currentRequestId)
        }

        await audio.play()
        engine.setIsSpeakingLoading(false)
        engine.setIsSpeaking(true)
      } catch (error) {
        if (currentRequestId !== engine.speakRequestRef.current) return
        if (error instanceof DOMException && error.name === "AbortError") return
        console.warn("Gemini speech synthesis failed, falling back to local speech synthesis:", error)
        engine.setIsSpeakingLoading(false)
        engine.setIsSpeaking(false)
        clearStates()
        engine.speakLocal(cleanText, currentRequestId)
      }
    },
    [engine, options]
  )

  return {
    isSpeakingLoading: engine.isSpeakingLoading,
    isSpeaking: engine.isSpeaking,
    speakingText: engine.speakingText,
    speakingCharIndex: engine.speakingCharIndex,
    preload,
    speak,
    stopSpeaking: engine.stopSpeaking,
  }
}
