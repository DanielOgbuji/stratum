import { useState, useEffect, useRef, useCallback } from "react"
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

export interface UseTextToSpeechOptions {
  onSpeakEnd?: () => void
}

export function useTextToSpeech(options?: UseTextToSpeechOptions) {
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [isSpeakingLoading, setIsSpeakingLoading] = useState(false)
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [isSpeaking, setIsSpeaking] = useState(false)
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [speakingText, setSpeakingText] = useState<string | null>(null)
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [speakingCharIndex, setSpeakingCharIndex] = useState<number | null>(null)

  const optionsRef = useRef(options)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const speakRequestRef = useRef(0)
  const speakingTextRef = useRef<string | null>(null)
  const progressTimerRef = useRef<number | null>(null)

  useEffect(() => {
    optionsRef.current = options
  }, [options])

  useEffect(() => {
    speakingTextRef.current = speakingText
  }, [speakingText])

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel()
      }
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
    }
  }, [])

  const speakLocalFallback = useCallback(
    (cleanText: string, currentRequestId?: number) => {
      if (typeof window === "undefined" || !window.speechSynthesis) {
        console.warn("Speech synthesis is not supported in this browser.")
        if (!currentRequestId || currentRequestId === speakRequestRef.current) {
          setIsSpeakingLoading(false)
          setIsSpeaking(false)
          setSpeakingText(null)
          setSpeakingCharIndex(null)
        }
        return
      }

      const utterance = new SpeechSynthesisUtterance(cleanText)

      const voices = window.speechSynthesis.getVoices()
      const preferredVoice =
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

      if (preferredVoice) {
        utterance.voice = preferredVoice
      }

      utterance.onstart = () => {
        if (!currentRequestId || currentRequestId === speakRequestRef.current) {
          setIsSpeakingLoading(false)
          setIsSpeaking(true)
          setSpeakingCharIndex(0)
        }
      }

      utterance.onboundary = (event) => {
        if (!currentRequestId || currentRequestId === speakRequestRef.current) {
          if (event.name === "word") {
            setSpeakingCharIndex(event.charIndex)
          }
        }
      }

      utterance.onend = () => {
        if (!currentRequestId || currentRequestId === speakRequestRef.current) {
          setIsSpeaking(false)
          setSpeakingText(null)
          setSpeakingCharIndex(null)
        }
        if (optionsRef.current?.onSpeakEnd) {
          optionsRef.current.onSpeakEnd()
        }
      }

      utterance.onerror = () => {
        if (!currentRequestId || currentRequestId === speakRequestRef.current) {
          setIsSpeaking(false)
          setSpeakingText(null)
          setSpeakingCharIndex(null)
        }
      }

      window.speechSynthesis.speak(utterance)
    },
    []
  )

  const stopSpeaking = useCallback(() => {
    speakRequestRef.current++
    setIsSpeakingLoading(false)
    setIsSpeaking(false)
    setSpeakingText(null)
    setSpeakingCharIndex(null)
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel()
    }
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
  }, [])

  const speak = useCallback(
    async (text: string) => {
      if (speakingTextRef.current === text) {
        stopSpeaking()
        return
      }

      stopSpeaking()

      const cleanText = cleanSpeechText(text)
      if (!cleanText) return

      const queueIdx = preloadQueue.indexOf(cleanText)
      if (queueIdx !== -1) {
        preloadQueue.splice(queueIdx, 1)
      }

      const currentRequestId = ++speakRequestRef.current
      setIsSpeakingLoading(true)
      setIsSpeaking(false)
      setSpeakingText(text)

      const clearAllSpeechStates = () => {
        if (currentRequestId === speakRequestRef.current) {
          setIsSpeakingLoading(false)
          setIsSpeaking(false)
          setSpeakingText(null)
          setSpeakingCharIndex(null)
        }
      }

      const setupAudioProgress = (audio: HTMLAudioElement) => {
        setSpeakingCharIndex(0)
        audio.preload = "auto"

        const updateProgress = () => {
          if (audio.duration && currentRequestId === speakRequestRef.current) {
            const index = Math.floor((audio.currentTime / audio.duration) * cleanText.length)
            setSpeakingCharIndex(index)
          }
        }

        audio.onplay = () => {
          progressTimerRef.current ??= window.setInterval(updateProgress, 50)
        }

        const stopTimer = () => {
          if (progressTimerRef.current !== null) {
            clearInterval(progressTimerRef.current)
            progressTimerRef.current = null
          }
        }

        audio.onpause = stopTimer
        audio.onended = stopTimer
        audio.onerror = stopTimer
        audio.ontimeupdate = updateProgress
      }

      const playFromUrl = async (audioUrl: string): Promise<boolean> => {
        const audio = new Audio(audioUrl)
        audioRef.current = audio
        setupAudioProgress(audio)
        setIsSpeakingLoading(false)
        setIsSpeaking(true)

        const handleEnded = (resolve: (value: boolean) => void) => {
          if (progressTimerRef.current !== null) {
            clearInterval(progressTimerRef.current)
            progressTimerRef.current = null
          }
          audioRef.current = null
          clearAllSpeechStates()
          if (optionsRef.current?.onSpeakEnd) {
            optionsRef.current.onSpeakEnd()
          }
          resolve(true)
        }

        const handleError = (resolve: (value: boolean) => void) => {
          clearAllSpeechStates()
          resolve(false)
        }

        return new Promise((resolve) => {
          // eslint-disable-next-line sonarjs/no-nested-functions -- event handler inside Promise constructor, requires resolve closure
          audio.onended = () => handleEnded(resolve)
          // eslint-disable-next-line sonarjs/no-nested-functions -- event handler inside Promise constructor, requires resolve closure
          audio.onerror = () => handleError(resolve)

          // eslint-disable-next-line sonarjs/no-nested-functions -- error handler inside Promise constructor, requires resolve closure
          audio.play().catch((err: unknown) => {
            if (err instanceof Error && err.name !== "AbortError") {
              clearAllSpeechStates()
            }
            resolve(false)
          })
        })
      }

      const cached = await resolveCachedAudio(cleanText)
      if (cached && currentRequestId === speakRequestRef.current) {
        const ok = await playFromUrl(cached.url)
        if (ok) return
        // Cache playback failed — remove corrupted cache entry and retry with Gemini
        console.warn("Cached audio playback failed, retrying with Gemini synthesis")
        await invalidateCachedAudio(cleanText)
        setIsSpeakingLoading(true)
      }

      try {
        const base64Audio = await synthesizeSpeechWithGemini(cleanText)

        if (currentRequestId !== speakRequestRef.current) {
          return
        }

        const wavBytes = addWavHeaderHelper(base64Audio)
        const blob = new Blob([wavBytes.buffer as ArrayBuffer], { type: "audio/wav" })
        const audioUrl = await storeCachedAudio(cleanText, blob)

        const audio = new Audio(audioUrl)
        audioRef.current = audio
        setupAudioProgress(audio)

        setIsSpeakingLoading(false)
        setIsSpeaking(true)

        audio.onended = () => {
          if (progressTimerRef.current !== null) {
            clearInterval(progressTimerRef.current)
            progressTimerRef.current = null
          }
          audioRef.current = null
          clearAllSpeechStates()
          if (optionsRef.current?.onSpeakEnd) {
            optionsRef.current.onSpeakEnd()
          }
        }

        audio.onerror = (e) => {
          console.warn("Gemini audio playback error, falling back to local speech synthesis:", e)
          clearAllSpeechStates()
          speakLocalFallback(cleanText, currentRequestId)
        }

        await audio.play()
      } catch (err) {
        if (currentRequestId !== speakRequestRef.current) {
          return
        }
        if (err instanceof DOMException && err.name === "AbortError") {
          return
        }
        console.warn(
          "Gemini speech synthesis failed, falling back to local speech synthesis:",
          err
        )
        clearAllSpeechStates()
        speakLocalFallback(cleanText, currentRequestId)
      }
    },
    [speakLocalFallback, stopSpeaking]
  )

  return {
    isSpeakingLoading,
    isSpeaking,
    speakingText,
    speakingCharIndex,
    preload,
    speak,
    stopSpeaking,
  }
}
