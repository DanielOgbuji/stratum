import { useState, useEffect, useRef, useCallback } from "react"
import { geminiCoordinator } from "~/lib/ai/gemini-client"
import { tryModels } from "~/lib/ai/try-models"
import { GeminiError } from "~/lib/gemini-error"

export interface UseSpeechToTextOptions {
  onResult?: (transcript: string) => void
  onEnd?: () => void
  onError?: (error: string) => void
}

interface GeminiPart {
  text?: string
}

interface GeminiContent {
  parts?: GeminiPart[]
}

interface GeminiCandidate {
  content?: GeminiContent
}

interface GeminiResponse {
  candidates?: GeminiCandidate[]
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

  return tryModels<string>(models, async (modelPath) =>
    geminiCoordinator.execute("speech", estTokens, async (apiKey) => {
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
        const data = (await response.json()) as GeminiResponse
        const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text ?? ""
        return textResult.trim()
      }

      const errorText = await response.clone().text()
      const isModelNotFoundError =
        response.status === 404 ||
        (response.status === 400 &&
          (errorText.includes("not found") ||
            errorText.includes("not supported")))

      if (isModelNotFoundError) {
        throw new GeminiError("MODEL_NOT_FOUND", "MODEL_NOT_FOUND")
      }

      if (
        response.status === 429 ||
        response.status === 403 ||
        errorText.includes("QUOTA_EXHAUSTED") ||
        errorText.includes("API_KEY_INVALID") ||
        errorText.includes("rate limit")
      ) {
        throw new GeminiError(`Quota limit reached (Status ${response.status})`, "QUOTA_EXHAUSTED")
      }

      throw new GeminiError(`Transcription failed: ${response.statusText}`, "API_ERROR")
    })
  , "audio transcription models")
}

export function useSpeechToText(options?: UseSpeechToTextOptions) {
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [isSupported, setIsSupported] = useState(false)
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [isListening, setIsListening] = useState(false)
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [isTranscribing, setIsTranscribing] = useState(false)
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [transcript, setTranscript] = useState("")
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [speechError, setSpeechError] = useState<string | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const discardRef = useRef(false)
  const optionsRef = useRef(options)

  useEffect(() => {
    optionsRef.current = options
  }, [options])

  /* eslint-disable react-hooks/set-state-in-effect -- mount-time browser feature check + MediaRecorder cleanup; not derived state */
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
        } catch {
          // ignore — MediaRecorder may already be stopped
        }
      }
    }
  }, [])
  /* eslint-enable react-hooks/set-state-in-effect */

  const startListening = useCallback(async () => {
    setSpeechError(null)
    setTranscript("")
    setIsTranscribing(false)

    if (!navigator.mediaDevices?.getUserMedia) {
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
        } catch (err) {
          console.error("Gemini audio transcription failed:", err)
          const errorMsg = err instanceof Error ? err.message : "Failed to transcribe audio."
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
    } catch (err) {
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
      } catch {
        // ignore — MediaRecorder may already be stopped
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
