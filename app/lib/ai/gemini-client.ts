import type { GeminiModality } from "./gemini-coordinator"
import { GeminiKeyCoordinator } from "./gemini-coordinator"
import {
  getGeminiApiKeys,
  assertGeminiApiKeys,
  resolveKeyName,
} from "./gemini-keys"
import { tryModels } from "./try-models"
import { GeminiError } from "~/lib/gemini-error"
import { db } from "~/lib/db"

let currentKeyIndex = 0

type GeminiRequestOptions = Omit<RequestInit, "headers" | "body"> & {
  body: Record<string, unknown>
  headers?: Record<string, string>
}

export const GEMINI_MODELS = [
  "models/gemini-2.5-flash:generateContent",
  "models/gemini-2.5-pro:generateContent",
  "models/gemini-1.5-pro:generateContent",
  "models/gemini-3.1-flash-lite:generateContent",
  "models/gemini-2.5-flash-lite:generateContent",
]

export { getGeminiApiKeys, assertGeminiApiKeys }

export const geminiCoordinator = new GeminiKeyCoordinator(getGeminiApiKeys())

export let activeModel = GEMINI_MODELS[0]

export function getActiveAiInfo() {
  const keys = getGeminiApiKeys()
  if (keys.length === 0) return { model: "None", keyName: "None" }

  return {
    model: activeModel.replace("models/", "").replace(":generateContent", ""),
    keyName: resolveKeyName(keys[currentKeyIndex], currentKeyIndex),
  }
}

export function setActiveModel(model: string) {
  const fullModelPath = model.includes("models/")
    ? model
    : `models/${model}:generateContent`
  if (GEMINI_MODELS.includes(fullModelPath)) {
    activeModel = fullModelPath
  }
}

// Request and token logging structure
interface RequestLogEntry {
  timestamp: number
  keyIndex: number
  model: string
  tokens: number
}

let inMemoryLogs: RequestLogEntry[] = []
if (typeof window !== "undefined") {
  db.requestLogs
    .toArray()
    .then((logs) => {
      const cutoff = Date.now() - 24 * 60 * 60 * 1000
      inMemoryLogs = logs.filter((l) => l.timestamp > cutoff)
    })
    .catch((error) => console.error("Failed to load request logs from Dexie:", error))
}

function getRequestLogs(): RequestLogEntry[] {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000
  return inMemoryLogs.filter((entry) => entry.timestamp > cutoff)
}

function logRequest(keyIndex: number, model: string, tokens: number) {
  const timestamp = Date.now()
  const entry: RequestLogEntry = { timestamp, keyIndex, model, tokens }
  inMemoryLogs.push(entry)

  const cutoff = timestamp - 24 * 60 * 60 * 1000
  inMemoryLogs = inMemoryLogs.filter((l) => l.timestamp > cutoff)

  if (typeof window !== "undefined") {
    db.requestLogs.add(entry).catch((error) => console.error("Failed to persist request log:", error))
  }
}

export function logApiRequest(keyIndex: number, model: string, tokens: number) {
  logRequest(keyIndex, model, tokens)
}

export interface KeyQuotaStatus {
  keyIndex: number
  keyName: string
  generation: { rpmUsed: number; tpmUsed: number; rpdUsed: number }
}

export function getApiKeysStatus(): KeyQuotaStatus[] {
  const keys = getGeminiApiKeys()
  const logs = getRequestLogs()
  const now = Date.now()

  const oneMinuteAgo = now - 60 * 1000
  const oneDayAgo = now - 24 * 60 * 60 * 1000

  return keys.map((apiKey, keyIdx) => {
    const keyName = resolveKeyName(apiKey, keyIdx)
    const keyLogs = logs.filter((l) => l.keyIndex === keyIdx)

    return {
      keyIndex: keyIdx,
      keyName,
      generation: {
        rpmUsed: keyLogs.filter((l) => l.timestamp > oneMinuteAgo).length,
        tpmUsed: keyLogs.filter((l) => l.timestamp > oneMinuteAgo).reduce((acc, l) => acc + l.tokens, 0),
        rpdUsed: keyLogs.filter((l) => l.timestamp > oneDayAgo).length,
      },
    }
  })
}

export async function fetchGeminiContent(
  options: GeminiRequestOptions
): Promise<Response> {
  assertGeminiApiKeys()
  const orderedModels = [
    activeModel,
    ...GEMINI_MODELS.filter((m) => m !== activeModel),
  ]

  const bodyText = JSON.stringify(options.body)
  const estTokens = Math.max(1000, Math.ceil(bodyText.length / 4))

  return tryModels(orderedModels, async (modelPath) =>
    geminiCoordinator.execute({ modality: "chat", estimatedTokens: estTokens, fn: async (apiKey, keyIndex, keyName, release) => {
      const url = `https://generativelanguage.googleapis.com/v1beta/${modelPath}?key=${apiKey}`

      const MAX_RETRIES = 3
      let lastError: Error | null = null

      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        if (attempt > 0) {
          await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt - 1)))
        }

        const res = await fetch(url, {
          ...options,
          headers: {
            "Content-Type": "application/json",
            ...options.headers,
          },
          body: JSON.stringify(options.body),
        })

        if (res.ok) {
          activeModel = modelPath
          currentKeyIndex = keyIndex

          let totalTokens = 1000
          try {
            const resClone = res.clone()
            const data = (await resClone.json()) as { usageMetadata?: { totalTokenCount?: number } }
            totalTokens = data.usageMetadata?.totalTokenCount ?? 1000
            logRequest(keyIndex, modelPath, totalTokens)
          } catch {
            logRequest(keyIndex, modelPath, 1000)
          }
          release(totalTokens)
          return res
        }

        const errorText = await res.clone().text()

        if (res.status === 503) {
          lastError = new Error(`Model overloaded (503), attempt ${attempt + 1}/${MAX_RETRIES + 1}`)
          continue
        }

        const isModelNotFoundError =
          res.status === 404 ||
          (res.status === 400 &&
            (errorText.includes("not found") ||
              errorText.includes("not supported")))

        if (isModelNotFoundError) {
          release(estTokens)
          throw new GeminiError("MODEL_NOT_FOUND", "MODEL_NOT_FOUND")
        }

        if (isQuotaOrKeyError(res, errorText)) {
          release(estTokens)
          throw new GeminiError(`Quota limit reached (Status ${res.status})`, "QUOTA_EXHAUSTED")
        }

        release(estTokens)
        return res
      }

      release(estTokens)
      throw lastError ?? new Error("Gemini request failed after retries")
    } })
  , "models")
}

function isQuotaOrKeyError(response: Response, errorText: string) {
  return (
    response.status === 429 ||
    response.status === 403 ||
    errorText.includes("QUOTA_EXHAUSTED") ||
    errorText.includes("API_KEY_INVALID") ||
    errorText.includes("rate limit")
  )
}

export function getCoordinatorCooldown(modality: GeminiModality = "chat"): { secondsLeft: number } | null {
  const info = geminiCoordinator.getCooldownInfo(modality)
  if (!info) return null
  return {
    secondsLeft: Math.max(0, Math.ceil((info.earliestUnblockMs - Date.now()) / 1000)),
  }
}

export const GEMINI_EMBEDDING_MODELS = [
  "models/gemini-embedding-001",
  "models/text-embedding-004",
]

export async function fetchGeminiEmbedding(text: string): Promise<number[]> {
  assertGeminiApiKeys()
  const estTokens = Math.ceil(text.length / 4)

  return tryModels(GEMINI_EMBEDDING_MODELS, async (modelPath) =>
    geminiCoordinator.execute({ modality: "embed", estimatedTokens: estTokens, fn: async (apiKey, keyIndex, keyName, release) => {
      const url = `https://generativelanguage.googleapis.com/v1/${modelPath}:embedContent?key=${apiKey}`
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: modelPath,
          content: {
            parts: [{ text }],
          },
        }),
      })

      if (response.ok) {
        const data = (await response.json()) as {
          embedding: { values: number[] }
        }
        logRequest(keyIndex, modelPath, estTokens)
        release(estTokens)
        return data.embedding.values
      }

      const errorText = await response.clone().text()
      if (isQuotaOrKeyError(response, errorText)) {
        release(estTokens)
        throw new GeminiError(`Embedding API quota limit reached`, "QUOTA_EXHAUSTED")
      }
      release(estTokens)
      throw new GeminiError(
        `Embedding API error: ${response.statusText}. Details: ${errorText}`,
        "API_ERROR"
      )
    } })
  , "models")
}

export async function fetchGeminiEmbeddingsBatch(texts: string[]): Promise<number[][]> {
  const BATCH_LIMIT = 100
  const results: number[][] = []

  const chunks: string[][] = []
  for (let i = 0; i < texts.length; i += BATCH_LIMIT) {
    chunks.push(texts.slice(i, i + BATCH_LIMIT))
  }

  console.debug(`[gemini-client] fetchGeminiEmbeddingsBatch: Chunked ${texts.length} inputs into ${chunks.length} batches of max ${BATCH_LIMIT}`)

  for (const chunk of chunks) {
    const chunkTexts = chunk
    const keys = assertGeminiApiKeys()
    const totalEstTokens = chunkTexts.reduce(
      (acc, text) => acc + Math.ceil(text.length / 4),
      0
    )
    const maxRetries = Math.max(keys.length, 5)

    const chunkResults = await tryModels(GEMINI_EMBEDDING_MODELS, async (modelPath) =>
      geminiCoordinator.execute({ modality: "embed", estimatedTokens: totalEstTokens, maxRetries, fn: async (apiKey, keyIndex, keyName, release) => {
        const url = `https://generativelanguage.googleapis.com/v1/${modelPath}:batchEmbedContents?key=${apiKey}`
        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            requests: chunkTexts.map((text) => ({
              model: modelPath,
              content: {
                parts: [{ text }],
              },
            })),
          }),
        })

        if (response.ok) {
          const data = (await response.json()) as {
            embeddings: { values: number[] }[]
          }
          logRequest(keyIndex, modelPath, totalEstTokens)
          release(totalEstTokens)
          return data.embeddings.map((emb) => emb.values)
        }

        const errorText = await response.clone().text()
        if (isQuotaOrKeyError(response, errorText)) {
          release(totalEstTokens)
          throw new GeminiError(`Batch Embedding API quota limit reached`, "QUOTA_EXHAUSTED")
        }
        release(totalEstTokens)
        throw new GeminiError(
          `Batch Embedding API error: ${response.statusText}. Details: ${errorText}`,
          "API_ERROR"
        )
      } })
    , "models")

    results.push(...chunkResults)
  }

  return results
}

export async function fetchLocalEmbeddingsBatch(texts: string[]): Promise<number[][]> {
  const response = await fetch("/api/embed", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ chunks: texts }),
  })

  if (!response.ok) {
    throw new Error(`Local embedding server returned status ${response.status}`)
  }

  const result = (await response.json()) as {
    success: boolean
    data: { chunk: string; embedding: number[] }[]
  }

  if (!result.success || !result.data) {
    throw new Error("Local embedding response was unsuccessful")
  }

  return result.data.map((item) => item.embedding)
}

interface BrowserExtractorOutput {
  data: Float32Array
}

type BrowserExtractor = (
  text: string,
  opts?: { pooling: string; normalize: boolean }
) => Promise<BrowserExtractorOutput>

let browserExtractorPromise: Promise<BrowserExtractor> | null = null

async function fetchBrowserEmbeddings(texts: string[]): Promise<number[][]> {
  console.debug("[EmbeddingClient] Falling back to browser-local embeddings generation...")
  if (!browserExtractorPromise) {
    const { pipeline, env } = await import("@huggingface/transformers")
    env.allowLocalModels = false
    browserExtractorPromise = pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2") as Promise<BrowserExtractor>
  }
  const extractor = await browserExtractorPromise
  const results: number[][] = []
  for (const text of texts) {
    const output = await extractor(text, {
      pooling: "mean",
      normalize: true,
    })
    results.push(Array.from(output.data))
  }
  return results
}

let isLocalServerUnavailable = false

export async function getEmbeddings(texts: string[]): Promise<number[][]> {
  if (!isLocalServerUnavailable) {
    try {
      return await fetchLocalEmbeddingsBatch(texts)
    } catch (error) {
      console.warn("[EmbeddingClient] Local server endpoint failed. Falling back to browser-local transformers.", error)
      isLocalServerUnavailable = true
    }
  }

  try {
    return await fetchBrowserEmbeddings(texts)
  } catch (browserError) {
    console.error("[EmbeddingClient] Browser-local embedding failed. Falling back to Gemini API.", browserError)
    return fetchGeminiEmbeddingsBatch(texts)
  }
}

export async function getEmbedding(text: string): Promise<number[]> {
  const results = await getEmbeddings([text])
  if (results.length === 0) {
    throw new Error("Failed to generate embedding")
  }
  return results[0]
}



