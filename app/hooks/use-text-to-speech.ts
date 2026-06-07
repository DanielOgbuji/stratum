import { useState, useEffect, useRef, useCallback } from "react"
import { db } from "~/lib/db"
import { geminiCoordinator, logApiRequest } from "~/lib/ai/gemini-client"

export interface UseTextToSpeechOptions {
  onSpeakEnd?: () => void
}

async function synthesizeSpeechWithGemini(text: string): Promise<string> {
  const models = [
    "models/gemini-3.1-flash-tts-preview:generateContent",
    "models/gemini-2.5-flash-preview-tts:generateContent",
  ]

  const estTokens = Math.max(1000, Math.ceil(text.length / 4))

  for (const modelPath of models) {
    try {
      const audioData = await geminiCoordinator.execute(
        "speech",
        estTokens,
        async (apiKey, keyIndex, keyName, release) => {
          const url = `https://generativelanguage.googleapis.com/v1beta/${modelPath}?key=${apiKey}`
          const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: `Read the following text explanation aloud clearly and naturally. Speak only the exact text provided, without any extra meta-commentary, introductory phrases, or markdown characters:\n\n${text}`,
                    },
                  ],
                },
              ],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: "Puck",
                    },
                  },
                },
              },
            }),
          })

          if (response.ok) {
            const data = await response.json()
            const audioPart = data.candidates?.[0]?.content?.parts?.find(
              (p: any) => p.inlineData && p.inlineData.mimeType.startsWith("audio/")
            )
            if (audioPart && audioPart.inlineData && audioPart.inlineData.data) {
              logApiRequest(keyIndex, modelPath, estTokens)
              release(estTokens)
              return audioPart.inlineData.data
            }
          }

          const errorText = await response.clone().text()
          const isModelNotFoundError =
            response.status === 404 ||
            (response.status === 400 &&
              (errorText.includes("not found") ||
                errorText.includes("not supported")))

          if (isModelNotFoundError) {
            const err = new Error("MODEL_NOT_FOUND")
            ;(err as any).isModelNotFound = true
            throw err
          }

          if (
            response.status === 429 ||
            response.status === 403 ||
            errorText.includes("QUOTA_EXHAUSTED") ||
            errorText.includes("API_KEY_INVALID") ||
            errorText.includes("rate limit")
          ) {
            const err = new Error(`Quota limit reached (Status ${response.status})`)
            ;(err as any).isQuota = true
            throw err
          }

          throw new Error(`TTS failed: ${response.statusText}`)
        }
      )

      return audioData
    } catch (err: any) {
      if (err.isModelNotFound) {
        continue
      }
      throw err
    }
  }

  throw new Error("All Gemini API keys and models exhausted for speech synthesis.")
}

const audioCache = new Map<string, string>()
const preloadQueue: string[] = []
let isProcessingQueue = false
const MIN_API_GAP_MS = 100

function addWavHeaderHelper(pcmBase64: string, sampleRate = 24000): Uint8Array {
  const binaryString =
    typeof window !== "undefined"
      ? window.atob(pcmBase64)
      : Buffer.from(pcmBase64, "base64").toString("binary")
  const len = binaryString.length
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i)
  }

  const numChannels = 1
  const bitsPerSample = 16
  const blockAlign = (numChannels * bitsPerSample) / 8
  const byteRate = sampleRate * blockAlign
  const dataSize = bytes.length

  const header = new ArrayBuffer(44)
  const view = new DataView(header)

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeString(0, "RIFF")
  view.setUint32(4, 36 + dataSize, true)
  writeString(8, "WAVE")
  writeString(12, "fmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, byteRate, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, bitsPerSample, true)
  writeString(36, "data")
  view.setUint32(40, dataSize, true)

  const wavBytes = new Uint8Array(44 + dataSize)
  wavBytes.set(new Uint8Array(header), 0)
  wavBytes.set(bytes, 44)
  return wavBytes
}

async function processPreloadQueue() {
  if (isProcessingQueue || preloadQueue.length === 0) return
  isProcessingQueue = true

  try {
    while (preloadQueue.length > 0) {
      const cleanText = preloadQueue[0]

      if (audioCache.has(cleanText)) {
        preloadQueue.shift()
        continue
      }

      try {
        const record = await db.speechCache.get(cleanText)
        if (record) {
          const audioUrl = URL.createObjectURL(record.audioData)
          audioCache.set(cleanText, audioUrl)
          preloadQueue.shift()
          continue
        }
      } catch (dbErr) {
        console.warn("Failed to check speechCache DB inside queue processor:", dbErr)
      }

      // Small delay loop pacing
      await new Promise((resolve) => setTimeout(resolve, MIN_API_GAP_MS))

      if (audioCache.has(cleanText)) {
        preloadQueue.shift()
        continue
      }

      try {
        const base64Audio = await synthesizeSpeechWithGemini(cleanText)
        const wavBytes = addWavHeaderHelper(base64Audio)
        const blob = new Blob([wavBytes], { type: "audio/wav" })
        const audioUrl = URL.createObjectURL(blob)
        audioCache.set(cleanText, audioUrl)

        try {
          await db.speechCache.put({ text: cleanText, audioData: blob })
        } catch (dbErr) {
          console.warn("Failed to save to speechCache DB inside queue processor:", dbErr)
        }
      } catch (err) {
        console.warn("Queue preload failed for text:", cleanText, err)
      }

      preloadQueue.shift()
    }
  } finally {
    isProcessingQueue = false
  }
}

export function resetSpeechQueueForTesting() {
  preloadQueue.length = 0
  isProcessingQueue = false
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

  const preload = useCallback(async (text: string) => {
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
    if (audioCache.has(cleanText)) return

    try {
      const record = await db.speechCache.get(cleanText)
      if (record) {
        const audioUrl = URL.createObjectURL(record.audioData)
        audioCache.set(cleanText, audioUrl)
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

    if (!useAi) return

    if (!preloadQueue.includes(cleanText)) {
      preloadQueue.push(cleanText)
      processPreloadQueue()
    }
  }, [])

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
        const blob = new Blob([wavBytes], { type: "audio/wav" })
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
