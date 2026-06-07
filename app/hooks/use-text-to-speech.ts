import { useState, useEffect, useRef, useCallback } from "react"
import { db } from "~/lib/db"
import {
  audioCache,
  preloadQueue,
  preload,
  addWavHeaderHelper,
  synthesizeSpeechWithGemini,
} from "~/lib/speech/speech-engine"

export interface UseTextToSpeechOptions {
  onSpeakEnd?: () => void
}

export function useTextToSpeech(options?: UseTextToSpeechOptions) {
  const [isSpeakingLoading, setIsSpeakingLoading] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [speakingText, setSpeakingText] = useState<string | null>(null)
  const [speakingCharIndex, setSpeakingCharIndex] = useState<number | null>(null)

  const optionsRef = useRef(options)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const speakRequestRef = useRef(0)

  useEffect(() => {
    optionsRef.current = options
  }, [options])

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
        ) ||
        voices.find(
          (v) => v.lang.startsWith("en") && v.name.toLowerCase().includes("google")
        ) ||
        voices.find(
          (v) => v.lang.startsWith("en") && v.name.toLowerCase().includes("microsoft")
        ) ||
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
      if (speakingText === text) {
        stopSpeaking()
        return
      }

      stopSpeaking()

      const cleanText = text
        .replace(/\$/g, "")
        .replace(/\\[a-zA-Z]+\{(.*?)\}/g, "$1")
        .replace(/\\[a-zA-Z]+/g, " ")
        .replace(/[\{\}]/g, "")
        .replace(/_/g, " ")
        .replace(/[\*\#`\[\]]/g, "")
        .replace(/\s+/g, " ")
        .trim()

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
        audio.ontimeupdate = () => {
          if (audio.duration && currentRequestId === speakRequestRef.current) {
            const index = Math.floor((audio.currentTime / audio.duration) * cleanText.length)
            setSpeakingCharIndex(index)
          }
        }
      }

      if (audioCache.has(cleanText)) {
        try {
          const audioUrl = audioCache.get(cleanText)!
          const audio = new Audio(audioUrl)
          audioRef.current = audio
          setupAudioProgress(audio)

          setIsSpeakingLoading(false)
          setIsSpeaking(true)

          audio.onended = () => {
            audioRef.current = null
            clearAllSpeechStates()
            if (optionsRef.current?.onSpeakEnd) {
              optionsRef.current.onSpeakEnd()
            }
          }

          audio.onerror = (e) => {
            console.warn(
              "Cached audio playback error, falling back to local speech synthesis:",
              e
            )
            clearAllSpeechStates()
            speakLocalFallback(cleanText, currentRequestId)
          }

          await audio.play()
          return
        } catch (err: any) {
          if (currentRequestId === speakRequestRef.current && err.name !== "AbortError") {
            console.warn(
              "Cached playback failed, falling back to local speech synthesis:",
              err
            )
            clearAllSpeechStates()
            speakLocalFallback(cleanText, currentRequestId)
          }
          return
        }
      }

      try {
        const record = await db.speechCache.get(cleanText)
        if (record && currentRequestId === speakRequestRef.current) {
          const audioUrl = URL.createObjectURL(record.audioData)
          audioCache.set(cleanText, audioUrl)

          const audio = new Audio(audioUrl)
          audioRef.current = audio
          setupAudioProgress(audio)

          setIsSpeakingLoading(false)
          setIsSpeaking(true)

          audio.onended = () => {
            audioRef.current = null
            clearAllSpeechStates()
            if (optionsRef.current?.onSpeakEnd) {
              optionsRef.current.onSpeakEnd()
            }
          }

          audio.onerror = (e) => {
            console.warn(
              "DB cached audio playback error, falling back to local speech synthesis:",
              e
            )
            clearAllSpeechStates()
            speakLocalFallback(cleanText, currentRequestId)
          }

          try {
            await audio.play()
          } catch (err: any) {
            if (currentRequestId === speakRequestRef.current && err.name !== "AbortError") {
              console.warn(
                "DB cached audio playback error, falling back to local speech synthesis:",
                err
              )
              clearAllSpeechStates()
              speakLocalFallback(cleanText, currentRequestId)
            }
            return
          }
          return
        }
      } catch (dbErr) {
        console.warn("Failed to check speechCache DB:", dbErr)
      }

      const useAi =
        text.includes("$") ||
        text.includes("\\") ||
        /[\^_=<>~]|[\u0370-\u03FF]|[\u2200-\u22FF]/.test(text) ||
        [
          "matrix",
          "vector",
          "integral",
          "derivative",
          "calculus",
          "theorem",
          "fraction",
          "algebra",
        ].some((k) => text.toLowerCase().includes(k))

      if (!useAi) {
        speakLocalFallback(cleanText, currentRequestId)
        return
      }

      try {
        const base64Audio = await synthesizeSpeechWithGemini(cleanText)

        if (currentRequestId !== speakRequestRef.current) {
          return
        }

        const wavBytes = addWavHeaderHelper(base64Audio)
        const blob = new Blob([wavBytes.buffer as ArrayBuffer], { type: "audio/wav" })
        const audioUrl = URL.createObjectURL(blob)
        audioCache.set(cleanText, audioUrl)

        try {
          await db.speechCache.put({ text: cleanText, audioData: blob })
        } catch (dbErr) {
          console.warn("Failed to save to speechCache DB:", dbErr)
        }

        const audio = new Audio(audioUrl)
        audioRef.current = audio
        setupAudioProgress(audio)

        setIsSpeakingLoading(false)
        setIsSpeaking(true)

        audio.onended = () => {
          audioRef.current = null
          clearAllSpeechStates()
          if (optionsRef.current?.onSpeakEnd) {
            optionsRef.current.onSpeakEnd()
          }
        }

        audio.onerror = (e) => {
          console.warn("Audio playback error, falling back to local speech synthesis:", e)
          clearAllSpeechStates()
          speakLocalFallback(cleanText, currentRequestId)
        }

        await audio.play()
      } catch (err: any) {
        if (currentRequestId !== speakRequestRef.current) {
          return
        }
        if (err.name === "AbortError") {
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
    [speakLocalFallback, speakingText, stopSpeaking]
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
