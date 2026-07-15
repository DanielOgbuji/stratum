import { useState, useEffect, useRef, useCallback } from "react"
import { selectPreferredVoice, cleanupSpeech } from "~/lib/speech/speech-utils"

export interface UseSpeechEngineOptions {
  onSpeakEnd?: () => void
}

export interface UseSpeechEngineReturn {
  isSpeakingLoading: boolean
  isSpeaking: boolean
  speakingText: string | null
  speakingCharIndex: number | null
  speakLocal: (cleanText: string, currentRequestId?: number) => void
  stopSpeaking: () => void
  setIsSpeakingLoading: (value: boolean) => void
  setIsSpeaking: (value: boolean) => void
  setSpeakingText: (value: string | null) => void
  setSpeakingCharIndex: (value: number | null) => void
  speakRequestRef: React.RefObject<number>
  speakingTextRef: React.RefObject<string | null>
  audioRef: React.RefObject<HTMLAudioElement | null>
  progressTimerRef: React.RefObject<number | null>
}

export function useSpeechEngine(options?: UseSpeechEngineOptions): UseSpeechEngineReturn {
  const [isSpeakingLoading, setIsSpeakingLoading] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [speakingText, setSpeakingText] = useState<string | null>(null)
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
      cleanupSpeech(audioRef)
    }
  }, [])

  const speakLocal = useCallback(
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
      const preferredVoice = selectPreferredVoice(voices)

      if (preferredVoice) {
        utterance.voice = preferredVoice
      }

      utterance.onstart = () => {
        if (!currentRequestId || currentRequestId === speakRequestRef.current) {
          setIsSpeakingLoading(false)
          setIsSpeaking(true)
          setSpeakingText(cleanText)
          setSpeakingCharIndex(0)
        }
      }

      utterance.onboundary = (event) => {
        if ((!currentRequestId || currentRequestId === speakRequestRef.current) && event.name === "word") {
            setSpeakingCharIndex(event.charIndex)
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
    cleanupSpeech(audioRef)
  }, [])

  return {
    isSpeakingLoading,
    isSpeaking,
    speakingText,
    speakingCharIndex,
    speakLocal,
    stopSpeaking,
    setIsSpeakingLoading,
    setIsSpeaking,
    setSpeakingText,
    setSpeakingCharIndex,
    speakRequestRef,
    speakingTextRef,
    audioRef,
    progressTimerRef,
  }
}
