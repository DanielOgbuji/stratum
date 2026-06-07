import { useState, useEffect, useRef, useCallback } from "react"
import { db } from "~/lib/db"

export interface UseSpeechOptions {
  onResult?: (transcript: string) => void
  onEnd?: () => void
  onError?: (error: string) => void
  onSpeakEnd?: () => void
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const base64data = (reader.result as string).split(",")[1]
      resolve(base64data)
    }
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

async function transcribeAudioWithGemini(base64Data: string, mimeType: string): Promise<string> {
  const keys = [
    import.meta.env.VITE_GEMINI_API_KEY_1,
    import.meta.env.VITE_GEMINI_API_KEY_2,
    import.meta.env.VITE_GEMINI_API_KEY_3,
    import.meta.env.VITE_GEMINI_API_KEY_4,
    import.meta.env.VITE_GEMINI_API_KEY_5,
    import.meta.env.VITE_GEMINI_API_KEY,
  ].filter(Boolean) as string[]

  if (keys.length === 0) {
    throw new Error("No Gemini API keys found.")
  }

  const models = [
    "models/gemini-3.1-flash-lite:generateContent",
    "models/gemini-2.5-flash:generateContent",
    "models/gemini-2.0-flash:generateContent",
  ]

  let lastError = new Error("All Gemini API keys and models exhausted.")
  
  for (const modelPath of models) {
    for (const key of keys) {
      const url = `https://generativelanguage.googleapis.com/v1beta/${modelPath}?key=${key}`
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    inlineData: {
                      mimeType,
                      data: base64Data,
                    },
                  },
                  {
                    text: "Transcribe this audio clip verbatim. Do not add any explanation, commentary, markdown, or introduction. Output ONLY the exact transcribed text.",
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.0,
            },
          }),
        })

        if (response.ok) {
          const data = await response.json()
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text || ""
          return text.trim()
        }
      } catch (err: any) {
        lastError = err
      }
    }
  }
  throw lastError
}

async function synthesizeSpeechWithGemini(text: string): Promise<string> {
  const keys = [
    import.meta.env.VITE_GEMINI_API_KEY_1,
    import.meta.env.VITE_GEMINI_API_KEY_2,
    import.meta.env.VITE_GEMINI_API_KEY_3,
    import.meta.env.VITE_GEMINI_API_KEY_4,
    import.meta.env.VITE_GEMINI_API_KEY_5,
    import.meta.env.VITE_GEMINI_API_KEY,
  ].filter(Boolean) as string[]

  if (keys.length === 0) {
    throw new Error("No Gemini API keys found.")
  }

  const models = [
    "models/gemini-3.1-flash-tts-preview:generateContent",
    "models/gemini-2.5-flash-preview-tts:generateContent",
  ]

  let lastError = new Error("All Gemini API keys and models exhausted for speech synthesis.")

  for (const modelPath of models) {
    for (const key of keys) {
      const url = `https://generativelanguage.googleapis.com/v1beta/${modelPath}?key=${key}`
      try {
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
            return audioPart.inlineData.data
          }
        } else if (response.status === 429) {
          const err = new Error("Gemini API Rate Limit Exceeded (429)")
          ;(err as any).isRateLimit = true
          throw err
        }
      } catch (err: any) {
        lastError = err
        if (err.isRateLimit) {
          break
        }
      }
    }
    if ((lastError as any).isRateLimit) {
      break
    }
  }
  throw lastError
}

const audioCache = new Map<string, string>()
const preloadQueue: string[] = []
let isProcessingQueue = false
let lastApiCallTime = 0
const MIN_API_GAP_MS = 21000 // 21 seconds to stay under 3 RPM safely

function addWavHeaderHelper(pcmBase64: string, sampleRate = 24000): Uint8Array {
  const binaryString = typeof window !== "undefined" ? window.atob(pcmBase64) : Buffer.from(pcmBase64, "base64").toString("binary")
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

      const now = Date.now()
      const timeSinceLastCall = now - lastApiCallTime
      if (timeSinceLastCall < MIN_API_GAP_MS) {
        const delay = MIN_API_GAP_MS - timeSinceLastCall
        await new Promise((resolve) => setTimeout(resolve, delay))
        continue
      }

      if (audioCache.has(cleanText)) {
        preloadQueue.shift()
        continue
      }

      try {
        lastApiCallTime = Date.now()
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
  lastApiCallTime = 0
}

export function useSpeech(options?: UseSpeechOptions) {
  const [isSupported, setIsSupported] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [transcript, setTranscript] = useState("")
  const [speechError, setSpeechError] = useState<string | null>(null)
  const [isSpeakingLoading, setIsSpeakingLoading] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [speakingText, setSpeakingText] = useState<string | null>(null)
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const audioContextRef = useRef<AudioContext | null>(null)
  const animationFrameIdRef = useRef<number | null>(null)
  const discardRef = useRef(false)
  const optionsRef = useRef(options)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const speakRequestRef = useRef(0)

  useEffect(() => {
    optionsRef.current = options
  }, [options])

  useEffect(() => {
    if (typeof window !== "undefined") {
      const supported = !!(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function" && window.MediaRecorder)
      setIsSupported(supported)
    }
    
    return () => {
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current)
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {})
      }
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel()
      }
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
    }
  }, [])

  const startListening = useCallback(async () => {
    stopSpeaking()
    setSpeechError(null)
    setTranscript("")
    setIsTranscribing(false)

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = "Audio recording is not supported in this browser."
      setSpeechError(msg)
      if (optionsRef.current?.onError) {
        optionsRef.current.onError(msg)
      }
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder
      audioChunksRef.current = []

      // Setup Web Audio API silence detection
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
      const audioContext = new AudioContextClass()
      audioContextRef.current = audioContext
      const source = audioContext.createMediaStreamSource(stream)
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 512
      source.connect(analyser)

      const bufferLength = analyser.frequencyBinCount
      const dataArray = new Uint8Array(bufferLength)

      let lastSoundTime = Date.now()
      const silenceDelay = 1500 // 1.5s silence threshold to auto-stop (allows natural thinking pauses)
      let volumeThreshold = 10 // baseline volume threshold, updated dynamically
      
      const startTime = Date.now()
      const noiseCalibrationDuration = 300 // measure ambient noise floor in first 300ms
      const noiseSamples: number[] = []

      const checkSilence = () => {
        if (!mediaRecorder || mediaRecorder.state !== "recording") return

        analyser.getByteFrequencyData(dataArray)
        let sum = 0
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i]
        }
        const average = sum / bufferLength

        const now = Date.now()

        // Calibrate ambient noise floor baseline
        if (now - startTime < noiseCalibrationDuration) {
          noiseSamples.push(average)
          const sumSamples = noiseSamples.reduce((a, b) => a + b, 0)
          const ambientNoise = sumSamples / noiseSamples.length
          volumeThreshold = Math.max(12, ambientNoise + 8) // baseline + offset buffer
        }

        if (average > volumeThreshold) {
          lastSoundTime = now
        }

        animationFrameIdRef.current = requestAnimationFrame(checkSilence)
      }

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstart = () => {
        setIsListening(true)
        animationFrameIdRef.current = requestAnimationFrame(checkSilence)
      }

      mediaRecorder.onstop = async () => {
        if (animationFrameIdRef.current) {
          cancelAnimationFrame(animationFrameIdRef.current)
          animationFrameIdRef.current = null
        }
        if (audioContextRef.current) {
          audioContextRef.current.close().catch(() => {})
          audioContextRef.current = null
        }

        stream.getTracks().forEach((track) => track.stop())

        if (discardRef.current) {
          audioChunksRef.current = []
          setIsListening(false)
          setIsTranscribing(false)
          discardRef.current = false
          if (optionsRef.current?.onEnd) {
            optionsRef.current.onEnd()
          }
          return
        }

        setIsTranscribing(true)

        const mimeType = mediaRecorder.mimeType || "audio/webm"
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType })
        audioChunksRef.current = []

        try {
          const base64Data = await blobToBase64(audioBlob)
          const text = await transcribeAudioWithGemini(base64Data, mimeType)
          setTranscript(text)
          if (optionsRef.current?.onResult && text.trim()) {
            optionsRef.current.onResult(text)
          }
        } catch (err: any) {
          console.error("Gemini audio transcription failed:", err)
          const errorMsg = err.message || "Failed to transcribe audio."
          setSpeechError(errorMsg)
          if (optionsRef.current?.onError) {
            optionsRef.current.onError(errorMsg)
          }
        } finally {
          setIsListening(false)
          setIsTranscribing(false)
          if (optionsRef.current?.onEnd) {
            optionsRef.current.onEnd()
          }
        }
      }

      mediaRecorder.start()
    } catch (err: any) {
      console.error("Failed to start media recording:", err)
      const errorMsg = "Microphone access blocked. Please enable microphone permission in browser settings."
      setSpeechError(errorMsg)
      if (optionsRef.current?.onError) {
        optionsRef.current.onError(errorMsg)
      }
    }
  }, [])

  const stopListening = useCallback((discard = false) => {
    discardRef.current = discard
    if (animationFrameIdRef.current) {
      cancelAnimationFrame(animationFrameIdRef.current)
      animationFrameIdRef.current = null
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {})
      audioContextRef.current = null
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop()
      } catch (e) {
        // ignore
      }
    }
  }, [])

  const speakLocalFallback = useCallback((cleanText: string, currentRequestId?: number) => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      console.warn("Speech synthesis is not supported in this browser.")
      return
    }

    const utterance = new SpeechSynthesisUtterance(cleanText)
    
    const voices = window.speechSynthesis.getVoices()
    const preferredVoice =
      voices.find((v) => v.lang.startsWith("en") && v.name.toLowerCase().includes("natural")) ||
      voices.find((v) => v.lang.startsWith("en") && v.name.toLowerCase().includes("google")) ||
      voices.find((v) => v.lang.startsWith("en") && v.name.toLowerCase().includes("microsoft")) ||
      voices.find((v) => v.lang.startsWith("en"))

    if (preferredVoice) {
      utterance.voice = preferredVoice
    }

    utterance.onstart = () => {
      if (!currentRequestId || currentRequestId === speakRequestRef.current) {
        setIsSpeakingLoading(false)
        setIsSpeaking(true)
      }
    }

    utterance.onend = () => {
      if (!currentRequestId || currentRequestId === speakRequestRef.current) {
        setIsSpeaking(false)
        setSpeakingText(null)
      }
      if (optionsRef.current?.onSpeakEnd) {
        optionsRef.current.onSpeakEnd()
      }
    }

    utterance.onerror = () => {
      if (!currentRequestId || currentRequestId === speakRequestRef.current) {
        setIsSpeaking(false)
        setSpeakingText(null)
      }
    }

    window.speechSynthesis.speak(utterance)
  }, [])

  const addWavHeader = useCallback((pcmBase64: string, sampleRate = 24000): Uint8Array => {
    const binaryString = typeof window !== "undefined" ? window.atob(pcmBase64) : Buffer.from(pcmBase64, "base64").toString("binary")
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
  }, [])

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
      ["matrix", "vector", "integral", "derivative", "calculus", "theorem", "fraction", "algebra"].some(k =>
        text.toLowerCase().includes(k)
      )

    if (!useAi) return

    // Queue text for rate-limited, serial preloading in the background
    if (!preloadQueue.includes(cleanText)) {
      preloadQueue.push(cleanText)
      processPreloadQueue()
    }
  }, [])

  const speak = useCallback(async (text: string) => {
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

    // Remove from preload queue if it is there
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
      }
    }

    // Check memory cache
    if (audioCache.has(cleanText)) {
      try {
        const audioUrl = audioCache.get(cleanText)!
        const audio = new Audio(audioUrl)
        audioRef.current = audio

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
          console.warn("Cached audio playback error, falling back to local speech synthesis:", e)
          clearAllSpeechStates()
          speakLocalFallback(cleanText, currentRequestId)
        }

        await audio.play()
        return
      } catch (err) {
        console.warn("Cached playback failed, falling back to local speech synthesis:", err)
        clearAllSpeechStates()
        speakLocalFallback(cleanText, currentRequestId)
        return
      }
    }

    // Check IndexedDB cache
    try {
      const record = await db.speechCache.get(cleanText)
      if (record && currentRequestId === speakRequestRef.current) {
        const audioUrl = URL.createObjectURL(record.audioData)
        audioCache.set(cleanText, audioUrl)

        const audio = new Audio(audioUrl)
        audioRef.current = audio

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
          console.warn("DB cached audio playback error, falling back to local speech synthesis:", e)
          clearAllSpeechStates()
          speakLocalFallback(cleanText, currentRequestId)
        }

        await audio.play()
        return
      }
    } catch (dbErr) {
      console.warn("Failed to check speechCache DB:", dbErr)
    }

    const useAi =
      text.includes("$") ||
      text.includes("\\") ||
      /[\^_=<>~]|[\u0370-\u03FF]|[\u2200-\u22FF]/.test(text) ||
      ["matrix", "vector", "integral", "derivative", "calculus", "theorem", "fraction", "algebra"].some(k =>
        text.toLowerCase().includes(k)
      )

    if (!useAi) {
      speakLocalFallback(cleanText, currentRequestId)
      return
    }

    try {
      lastApiCallTime = Date.now() // Track call to coordinate rate limits with preload queue
      const base64Audio = await synthesizeSpeechWithGemini(cleanText)
      
      if (currentRequestId !== speakRequestRef.current) {
        return
      }

      const wavBytes = addWavHeader(base64Audio)
      const blob = new Blob([wavBytes], { type: "audio/wav" })
      const audioUrl = URL.createObjectURL(blob)
      audioCache.set(cleanText, audioUrl) // Save to memory cache
      
      try {
        await db.speechCache.put({ text: cleanText, audioData: blob }) // Save to IndexedDB
      } catch (dbErr) {
        console.warn("Failed to save to speechCache DB:", dbErr)
      }
      
      const audio = new Audio(audioUrl)
      audioRef.current = audio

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
    } catch (err) {
      if (currentRequestId !== speakRequestRef.current) {
        return
      }
      console.warn("Gemini speech synthesis failed, falling back to local speech synthesis:", err)
      clearAllSpeechStates()
      speakLocalFallback(cleanText, currentRequestId)
    }
  }, [speakLocalFallback, addWavHeader, speakingText])

  const stopSpeaking = useCallback(() => {
    speakRequestRef.current++
    setIsSpeakingLoading(false)
    setIsSpeaking(false)
    setSpeakingText(null)
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel()
    }
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
  }, [])

  return {
    isSupported,
    isListening,
    isTranscribing,
    transcript,
    speechError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    preload,
    isSpeakingLoading,
    isSpeaking,
    speakingText,
  }
}
