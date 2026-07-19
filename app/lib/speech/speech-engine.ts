import { db, evictStaleData } from "~/lib/db"
import { geminiCoordinator, logApiRequest } from "~/lib/ai/gemini-client"
import { tryModels } from "~/lib/ai/try-models"
import { GeminiError } from "~/lib/gemini-error"

interface GeminiTtsResponse {
  candidates?: {
    content?: {
      parts?: {
        inlineData?: { mimeType: string; data: string }
      }[]
    }
  }[]
}

const MAX_CACHE_ENTRIES = 50
const MAX_PRELOAD_QUEUE = 20

class LruBlobCache {
  private map = new Map<string, string>()
  private max: number

  constructor(max: number) {
    this.max = max
  }

  get(key: string): string | undefined {
    if (!this.map.has(key)) return undefined
    const value = this.map.get(key)
    if (value === undefined) return undefined
    this.map.delete(key)
    this.map.set(key, value)
    return value
  }

  set(key: string, url: string): void {
    if (this.map.has(key)) {
      // Don't revoke the old URL — it may be in use by an Audio element that
      // was created from a resolveCachedAudio() call that raced with another
      // cache resolution for the same key. The old blob data is cleaned up
      // when the page is closed.
      this.map.delete(key)
    } else if (this.map.size >= this.max) {
      const oldest = this.map.keys().next().value
      if (oldest !== undefined) {
        const oldUrl = this.map.get(oldest)
        if (oldUrl !== undefined) {
          URL.revokeObjectURL(oldUrl)
          this.map.delete(oldest)
        }
      }
    }
    this.map.set(key, url)
  }

  delete(key: string): void {
    if (this.map.has(key)) {
      const oldUrl = this.map.get(key)
      if (oldUrl !== undefined) {
        URL.revokeObjectURL(oldUrl)
      }
      this.map.delete(key)
    }
  }

  clear(): void {
    for (const url of this.map.values()) {
      URL.revokeObjectURL(url)
    }
    this.map.clear()
  }

  get size(): number {
    return this.map.size
  }
}

export const audioCache = new LruBlobCache(MAX_CACHE_ENTRIES)
export const preloadQueue: string[] = []
let isProcessingQueue = false
const MIN_API_GAP_MS = 100

export async function synthesizeSpeechWithGemini(text: string): Promise<string> {
  const models = [
    "models/gemini-3.1-flash-tts-preview:generateContent",
    "models/gemini-2.5-flash-preview-tts:generateContent",
  ]

  const estTokens = Math.max(1000, Math.ceil(text.length / 4))

  return tryModels<string>(models, async (modelPath) =>
    geminiCoordinator.execute<string>({ modality: "speech", estimatedTokens: estTokens, fn: async (apiKey, keyIndex, keyName, release) => {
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
        const data = (await response.json()) as GeminiTtsResponse
        const audioPart = data.candidates?.[0]?.content?.parts?.find(
          (p) => p.inlineData?.mimeType.startsWith("audio/")
        )
        if (audioPart?.inlineData?.data) {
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

      throw new GeminiError(`TTS failed: ${response.statusText}`, "API_ERROR")
    } })
  , "speech synthesis models")
}

export function cleanSpeechText(text: string | undefined): string {
  return (text ?? "")
    .replaceAll('$', "")
    .replaceAll(/\\[a-zA-Z]+\{(.*?)\}/g, "$1")
    .replaceAll(/\\[a-zA-Z]+/g, " ")
    .replaceAll(/[{}]/g, "")
    .replaceAll('_', " ")
    .replaceAll(/[*#`[\]]/g, "")
    .replaceAll(/\s+/g, " ")
    .trim()
}

export function shouldUseGeminiTts(_text: string): boolean {
  return true
}

export async function resolveCachedAudio(
  cleanText: string
): Promise<{ source: "memory" | "db"; url: string } | null> {
  const memoryUrl = audioCache.get(cleanText)
  if (memoryUrl) return { source: "memory", url: memoryUrl }

  try {
    const record = await db.speechCache.get(cleanText)
    if (record) {
      const url = URL.createObjectURL(record.audioData)
      audioCache.set(cleanText, url)
      return { source: "db", url }
    }
  } catch (error) {
    console.warn("Failed to check speechCache DB:", error)
  }

  return null
}

export async function invalidateCachedAudio(cleanText: string): Promise<void> {
  audioCache.delete(cleanText)
  try {
    await db.speechCache.delete(cleanText)
  } catch { /* ignore */ }
}

export async function storeCachedAudio(cleanText: string, blob: Blob): Promise<string> {
  const audioUrl = URL.createObjectURL(blob)
  audioCache.set(cleanText, audioUrl)

  try {
    await db.speechCache.put({ text: cleanText, audioData: blob, updatedAt: Date.now() })
    void evictStaleData()
  } catch (error) {
    if (error instanceof DOMException && error.name === "QuotaExceededError") {
      console.warn("IndexedDB quota exceeded for speech cache; clearing old entries")
      await db.speechCache.orderBy("updatedAt").limit(100).delete()
      try {
        await db.speechCache.put({ text: cleanText, audioData: blob, updatedAt: Date.now() })
      } catch { /* give up */ }
    } else {
      console.warn("Failed to save to speechCache DB:", error)
    }
  }

  return audioUrl
}

export function addWavHeaderHelper(pcmBase64: string, sampleRate = 24000): Uint8Array {
  const binaryString =
    typeof window === "undefined"
      ? Buffer.from(pcmBase64, "base64").toString("binary")
      : window.atob(pcmBase64)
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

      if (await resolveCachedAudio(cleanText)) {
        preloadQueue.shift()
        continue
      }

      // Small delay loop pacing
      await new Promise((resolve) => setTimeout(resolve, MIN_API_GAP_MS))

      if (await resolveCachedAudio(cleanText)) {
        preloadQueue.shift()
        continue
      }

      try {
        const base64Audio = await synthesizeSpeechWithGemini(cleanText)
        const wavBytes = addWavHeaderHelper(base64Audio)
        const blob = new Blob([wavBytes.buffer as ArrayBuffer], { type: "audio/wav" })
        await storeCachedAudio(cleanText, blob)
      } catch (error) {
        console.warn("Queue preload failed for text:", cleanText, error)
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

export async function preload(text: string): Promise<void> {
  const cleanText = cleanSpeechText(text)
  if (!cleanText) return
  if (await resolveCachedAudio(cleanText)) return

  if (!preloadQueue.includes(cleanText)) {
    if (!isProcessingQueue && preloadQueue.length >= MAX_PRELOAD_QUEUE) {
      preloadQueue.shift()
    }
    preloadQueue.push(cleanText)
    void processPreloadQueue()
  }
}
