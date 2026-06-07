import { useState, useEffect, useRef, useCallback } from "react"
import { geminiCoordinator } from "~/lib/ai/gemini-client"

export interface UseSpeechToTextOptions {
  onResult?: (transcript: string) => void
  onEnd?: () => void
  onError?: (error: string) => void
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
  const models = [
    "models/gemini-3.1-flash-lite:generateContent",
    "models/gemini-2.5-flash:generateContent",
    "models/gemini-2.0-flash:generateContent",
  ]

  const estTokens = 2000

  for (const modelPath of models) {
    try {
      const text = await geminiCoordinator.execute(
        "speech",
        estTokens,
        async (apiKey) => {
          const url = `https://generativelanguage.googleapis.com/v1beta/${modelPath}?key=${apiKey}`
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
            const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || ""
            return textResult.trim()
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

          throw new Error(`Transcription failed: ${response.statusText}`)
        }
      )

      return text
    } catch (err: any) {
      if (err.isModelNotFound) {
        continue
      }
      throw err
    }
  }

  throw new Error("All Gemini API keys and models exhausted for audio transcription.")
}

export function useSpeechToText(options?: UseSpeechToTextOptions) {
  const [isSupported, setIsSupported] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [transcript, setTranscript] = useState("")
  const [speechError, setSpeechError] = useState<string | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const discardRef = useRef(false)
  const optionsRef = useRef(options)

  useEffect(() => {
    optionsRef.current = options
  }, [options])

  useEffect(() => {
    if (typeof window !== "undefined") {
      const supported = !!(
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === "function" &&
        window.MediaRecorder
      )
      setIsSupported(supported)
    }

    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop()
        } catch (e) {
          // ignore
        }
      }
    }
  }, [])

  const startListening = useCallback(async () => {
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

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstart = () => {
        setIsListening(true)
      }

      mediaRecorder.onstop = async () => {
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
      const errorMsg =
        "Microphone access blocked. Please enable microphone permission in browser settings."
      setSpeechError(errorMsg)
      if (optionsRef.current?.onError) {
        optionsRef.current.onError(errorMsg)
      }
    }
  }, [])

  const stopListening = useCallback((discard = false) => {
    discardRef.current = discard
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop()
      } catch (e) {
        // ignore
      }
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
  }
}
