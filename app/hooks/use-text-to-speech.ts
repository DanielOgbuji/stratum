import { useCallback, useRef, useEffect } from "react"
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

  const onSpeakEndRef = useRef(options?.onSpeakEnd)
  useEffect(() => { onSpeakEndRef.current = options?.onSpeakEnd })

  const engineRef = useRef(engine)
  engineRef.current = engine

  const speak = useCallback(
    async (text: string) => {
      const e = engineRef.current
      if (e.speakingTextRef.current === text) {
        e.stopSpeaking()
        return
      }

      e.stopSpeaking()

      const cleanText = cleanSpeechText(text)
      if (!cleanText) return

      e.setIsSpeakingLoading(true)
      e.setSpeakingText(text)

      const queueIdx = preloadQueue.indexOf(cleanText)
      if (queueIdx !== -1) {
        preloadQueue.splice(queueIdx, 1)
      }

      const currentRequestId = ++e.speakRequestRef.current
      e.speakRequestRef.current = currentRequestId

      const clearStates = () => {
        if (currentRequestId === e.speakRequestRef.current) {
          e.stopSpeaking()
        }
      }

      const setupGeminiAudio = (audio: HTMLAudioElement) => {
        e.audioRef.current = audio
        setupAudioProgress({
          audio,
          textLength: cleanText.length,
          requestId: currentRequestId,
          getRequestId: () => e.speakRequestRef.current,
          timerRef: e.progressTimerRef,
          onProgress: (index) => e.setSpeakingCharIndex(index),
        })
      }

      const cached = await resolveCachedAudio(cleanText)
      if (cached && currentRequestId === e.speakRequestRef.current) {
        const audio = new Audio(cached.url)
        setupGeminiAudio(audio)

        const ok = await new Promise<boolean>((resolve) => {
          audio.onplay = () => {
            e.setIsSpeakingLoading(false)
            e.setIsSpeaking(true)
          }
          audio.onended = () => {
            if (e.progressTimerRef.current !== null) {
              clearInterval(e.progressTimerRef.current)
              e.progressTimerRef.current = null
            }
            e.audioRef.current = null
            e.setIsSpeaking(false)
            clearStates()
            if (onSpeakEndRef.current) onSpeakEndRef.current()
            resolve(true)
          }
          audio.onerror = () => {
            e.setIsSpeakingLoading(false)
            e.setIsSpeaking(false)
            clearStates()
            resolve(false)
          }
          audio.play().catch((error: unknown) => {
            if (error instanceof Error && error.name !== "AbortError") {
              e.setIsSpeakingLoading(false)
              e.setIsSpeaking(false)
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
        if (currentRequestId !== e.speakRequestRef.current) return

        const wavBytes = addWavHeaderHelper(base64Audio)
        const blob = new Blob([wavBytes.buffer as ArrayBuffer], { type: "audio/wav" })
        const audioUrl = await storeCachedAudio(cleanText, blob)

        const audio = new Audio(audioUrl)
        setupGeminiAudio(audio)

        audio.onplay = () => {
          e.setIsSpeakingLoading(false)
          e.setIsSpeaking(true)
        }

        audio.onended = () => {
          if (e.progressTimerRef.current !== null) {
            clearInterval(e.progressTimerRef.current)
            e.progressTimerRef.current = null
          }
          e.audioRef.current = null
          e.setIsSpeaking(false)
          clearStates()
          if (onSpeakEndRef.current) onSpeakEndRef.current()
        }

        audio.onerror = () => {
          console.warn("Gemini audio playback error, falling back to local speech synthesis")
          e.setIsSpeakingLoading(false)
          e.setIsSpeaking(false)
          clearStates()
          e.speakLocal(cleanText, currentRequestId)
        }

        await audio.play()
        e.setIsSpeakingLoading(false)
        e.setIsSpeaking(true)
      } catch (error) {
        if (currentRequestId !== e.speakRequestRef.current) return
        if (error instanceof DOMException && error.name === "AbortError") return
        console.warn("Gemini speech synthesis failed, falling back to local speech synthesis:", error)
        e.setIsSpeakingLoading(false)
        e.setIsSpeaking(false)
        clearStates()
        e.speakLocal(cleanText, currentRequestId)
      }
    },
    []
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
