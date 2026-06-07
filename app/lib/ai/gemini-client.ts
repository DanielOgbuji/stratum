import { GeminiKeyCoordinator } from "./gemini-coordinator"

let currentKeyIndex = 0

type GeminiRequestOptions = Omit<RequestInit, "headers" | "body"> & {
  body: object
  headers?: Record<string, string>
}

export const GEMINI_MODELS = [
  "models/gemini-3.1-flash-lite:generateContent",
  "models/gemini-2.5-flash-lite:generateContent",
]

export function getGeminiApiKeys() {
  return [
    import.meta.env.VITE_GEMINI_API_KEY_1,
    import.meta.env.VITE_GEMINI_API_KEY_2,
    import.meta.env.VITE_GEMINI_API_KEY_3,
    import.meta.env.VITE_GEMINI_API_KEY_4,
    import.meta.env.VITE_GEMINI_API_KEY_5,
    import.meta.env.VITE_GEMINI_API_KEY_6,
    import.meta.env.VITE_GEMINI_API_KEY_7,
    import.meta.env.VITE_GEMINI_API_KEY_8,
    import.meta.env.VITE_GEMINI_API_KEY_9,
    import.meta.env.VITE_GEMINI_API_KEY_10,
    import.meta.env.VITE_GEMINI_API_KEY,
  ].filter(Boolean) as string[]
}

export function assertGeminiApiKeys() {
  const keys = getGeminiApiKeys()

  if (keys.length === 0) {
    throw new Error(
      "No Gemini API keys found. Please set VITE_GEMINI_API_KEY_1..10 or VITE_GEMINI_API_KEY."
    )
  }

  return keys
}

export const geminiCoordinator = new GeminiKeyCoordinator(getGeminiApiKeys())

export let activeModel = GEMINI_MODELS[0]

export function getActiveAiInfo() {
  const keys = getGeminiApiKeys()
  if (keys.length === 0) return { model: "None", keyName: "None" }

  const apiKey = keys[currentKeyIndex]
  let keyName = `Key ${currentKeyIndex + 1}`

  if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_1) keyName = "Key 1"
  else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_2) keyName = "Key 2"
  else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_3) keyName = "Key 3"
  else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_4) keyName = "Key 4"
  else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_5) keyName = "Key 5"
  else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_6) keyName = "Key 6"
  else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_7) keyName = "Key 7"
  else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_8) keyName = "Key 8"
  else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_9) keyName = "Key 9"
  else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_10) keyName = "Key 10"
  else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY)
    keyName = "Default Key"

  return {
    model: activeModel.replace("models/", "").replace(":generateContent", ""),
    keyName,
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

  return keys.map((_, keyIdx) => {
    let keyName = `Key ${keyIdx + 1}`
    const apiKey = keys[keyIdx]
    if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_1) keyName = "Key 1"
    else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_2) keyName = "Key 2"
    else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_3) keyName = "Key 3"
    else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_4) keyName = "Key 4"
    else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_5) keyName = "Key 5"
    else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_6) keyName = "Key 6"
    else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_7) keyName = "Key 7"
    else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_8) keyName = "Key 8"
    else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_9) keyName = "Key 9"
    else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY_10) keyName = "Key 10"
    else if (apiKey === import.meta.env.VITE_GEMINI_API_KEY) keyName = "Default Key"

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

  for (const modelPath of orderedModels) {
    try {
      const response = await geminiCoordinator.execute(
        "chat",
        estTokens,
        async (apiKey, keyIndex, keyName, release) => {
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
            const err = new Error("MODEL_NOT_FOUND")
            ;(err as any).isModelNotFound = true
            throw err
          }

          if (isQuotaOrKeyError(res, errorText)) {
            const err = new Error(`Quota limit reached (Status ${res.status})`)
            ;(err as any).isQuota = true
            throw err
          }

          return res
        }
      )

      return response
    } catch (err: any) {
      if (err.isModelNotFound) {
        console.warn(
          `Model ${modelPath} is not supported or not found. Falling back to next model.`
        )
        continue
      }
      throw err
    }
  }

  throw new Error("All Gemini API keys and models exhausted or failed.")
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
        const err = new Error(`Embedding API quota limit reached`)
        ;(err as any).isQuota = true
        throw err
      }
      throw new Error(
        `Embedding API error: ${response.statusText}. Details: ${errorText}`
      )
    }
  )
}

export async function fetchGeminiEmbeddingsBatch(texts: string[]): Promise<number[][]> {
  assertGeminiApiKeys()
  const totalEstTokens = texts.reduce(
    (acc, text) => acc + Math.ceil(text.length / 4),
    0
  )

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
        const err = new Error(`Batch Embedding API quota limit reached`)
        ;(err as any).isQuota = true
        throw err
      }
      throw new Error(
        `Batch Embedding API error: ${response.statusText}. Details: ${errorText}`
      )
    }
  )
}
