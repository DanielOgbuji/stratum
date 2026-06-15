import type { GeminiModality } from "./gemini-coordinator"
import { GeminiKeyCoordinator } from "./gemini-coordinator"
import {
  getGeminiApiKeys,
  assertGeminiApiKeys,
  resolveKeyName,
} from "./gemini-keys"
import { tryModels } from "./try-models"
import { GeminiError } from "~/lib/gemini-error"

let currentKeyIndex = 0

type GeminiRequestOptions = Omit<RequestInit, "headers" | "body"> & {
  body: Record<string, unknown>
  headers?: Record<string, string>
}

export const GEMINI_MODELS = [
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

function getRequestLogs(): RequestLogEntry[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem("stratum_gemini_request_logs")
    if (!raw) return []
    const parsed = JSON.parse(raw) as RequestLogEntry[]
    const cutoff = Date.now() - 24 * 60 * 60 * 1000 // Cutoff logs older than 24 hours
    return parsed.filter((entry) => entry.timestamp > cutoff)
  } catch {
    return []
  }
}

function saveRequestLogs(logs: RequestLogEntry[]) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem("stratum_gemini_request_logs", JSON.stringify(logs))
  } catch (e) {
    console.error("Failed to save request logs:", e)
  }
}

function logRequest(keyIndex: number, model: string, tokens: number) {
  const logs = getRequestLogs()
  logs.push({
    timestamp: Date.now(),
    keyIndex,
    model,
    tokens,
  })
  saveRequestLogs(logs)
}

export function logApiRequest(keyIndex: number, model: string, tokens: number) {
  logRequest(keyIndex, model, tokens)
}

export interface KeyQuotaStatus {
  keyIndex: number
  keyName: string
  embedding: { rpmUsed: number; tpmUsed: number; rpdUsed: number }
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
    const embedLogs = keyLogs.filter((l) => l.model.includes("embedding"))
    const genLogs = keyLogs.filter((l) => !l.model.includes("embedding"))

    return {
      keyIndex: keyIdx,
      keyName,
      embedding: {
        rpmUsed: embedLogs.filter((l) => l.timestamp > oneMinuteAgo).length,
        tpmUsed: embedLogs.filter((l) => l.timestamp > oneMinuteAgo).reduce((acc, l) => acc + l.tokens, 0),
        rpdUsed: embedLogs.filter((l) => l.timestamp > oneDayAgo).length,
      },
      generation: {
        rpmUsed: genLogs.filter((l) => l.timestamp > oneMinuteAgo).length,
        tpmUsed: genLogs.filter((l) => l.timestamp > oneMinuteAgo).reduce((acc, l) => acc + l.tokens, 0),
        rpdUsed: genLogs.filter((l) => l.timestamp > oneDayAgo).length,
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
    geminiCoordinator.execute("chat", estTokens, async (apiKey, keyIndex, keyName, release) => {
      const url = `https://generativelanguage.googleapis.com/v1beta/${modelPath}?key=${apiKey}`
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
          const data = await resClone.json()
          totalTokens = data.usageMetadata?.totalTokenCount || 1000
          logRequest(keyIndex, modelPath, totalTokens)
        } catch {
          logRequest(keyIndex, modelPath, 1000)
        }
        release(totalTokens)
        return res
      }

      const errorText = await res.clone().text()
      const isModelNotFoundError =
        res.status === 404 ||
        (res.status === 400 &&
          (errorText.includes("not found") ||
            errorText.includes("not supported")))

      if (isModelNotFoundError) {
        throw new GeminiError("MODEL_NOT_FOUND", "MODEL_NOT_FOUND")
      }

      if (isQuotaOrKeyError(res, errorText)) {
        throw new GeminiError(`Quota limit reached (Status ${res.status})`, "QUOTA_EXHAUSTED")
      }

      return res
    })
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

export async function fetchGeminiEmbedding(text: string): Promise<number[]> {
  assertGeminiApiKeys()
  const estTokens = Math.ceil(text.length / 4)

  return geminiCoordinator.execute(
    "embed",
    estTokens,
    async (apiKey, keyIndex, keyName, release) => {
      const url = `https://generativelanguage.googleapis.com/v1/models/gemini-embedding-001:embedContent?key=${apiKey}`
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "models/gemini-embedding-001",
          content: {
            parts: [{ text }],
          },
        }),
      })

      if (response.ok) {
        const data = (await response.json()) as {
          embedding: { values: number[] }
        }
        logRequest(keyIndex, "models/gemini-embedding-001", estTokens)
        currentKeyIndex = keyIndex
        release(estTokens)
        return data.embedding.values
      }

      const errorText = await response.clone().text()
      if (isQuotaOrKeyError(response, errorText)) {
        throw new GeminiError(`Embedding API quota limit reached`, "QUOTA_EXHAUSTED")
      }
      throw new GeminiError(
        `Embedding API error: ${response.statusText}. Details: ${errorText}`,
        "API_ERROR"
      )
    }
  )
}

export async function fetchGeminiEmbeddingsBatch(texts: string[]): Promise<number[][]> {
  const keys = assertGeminiApiKeys()
  const totalEstTokens = texts.reduce(
    (acc, text) => acc + Math.ceil(text.length / 4),
    0
  )

  const maxRetries = Math.max(keys.length, 5)

  return geminiCoordinator.execute(
    "embed",
    totalEstTokens,
    async (apiKey, keyIndex, keyName, release) => {
      const url = `https://generativelanguage.googleapis.com/v1/models/gemini-embedding-001:batchEmbedContents?key=${apiKey}`
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          requests: texts.map((text) => ({
            model: "models/gemini-embedding-001",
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
        logRequest(keyIndex, "models/gemini-embedding-001", totalEstTokens)
        currentKeyIndex = keyIndex
        release(totalEstTokens)
        return data.embeddings.map((emb) => emb.values)
      }

      const errorText = await response.clone().text()
      if (isQuotaOrKeyError(response, errorText)) {
        throw new GeminiError(`Batch Embedding API quota limit reached`, "QUOTA_EXHAUSTED")
      }
      throw new GeminiError(
        `Batch Embedding API error: ${response.statusText}. Details: ${errorText}`,
        "API_ERROR"
      )
    },
    maxRetries
  )
}
