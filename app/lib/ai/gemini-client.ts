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
    import.meta.env.VITE_GEMINI_API_KEY,
  ].filter(Boolean) as string[]
}

export function assertGeminiApiKeys() {
  const keys = getGeminiApiKeys()

  if (keys.length === 0) {
    throw new Error(
      "No Gemini API keys found. Please set VITE_GEMINI_API_KEY_1..5 or VITE_GEMINI_API_KEY."
    )
  }

  return keys
}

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
  const keys = assertGeminiApiKeys()
  const orderedModels = [
    activeModel,
    ...GEMINI_MODELS.filter((m) => m !== activeModel),
  ]

  for (const modelPath of orderedModels) {
    let keyAttempts = 0

    while (keyAttempts < keys.length) {
      const apiKey = keys[currentKeyIndex]
      const url = `https://generativelanguage.googleapis.com/v1beta/${modelPath}?key=${apiKey}`

      try {
        const response = await fetch(url, {
          ...options,
          headers: {
            "Content-Type": "application/json",
            ...options.headers,
          },
          body: JSON.stringify(options.body),
        })

        if (response.ok) {
          activeModel = modelPath

          // Track usage details
          try {
            const responseClone = response.clone()
            const data = await responseClone.json()
            const totalTokens = data.usageMetadata?.totalTokenCount || 1000
            logRequest(currentKeyIndex, modelPath, totalTokens)
          } catch {
            logRequest(currentKeyIndex, modelPath, 1000)
          }

          // Successful call: rotate index for round-robin
          rotateGeminiKey(keys.length)
          return response
        }

        const errorText = await response.clone().text()
        const isModelNotFoundError =
          response.status === 404 ||
          (response.status === 400 &&
            (errorText.includes("not found") ||
              errorText.includes("not supported")))

        if (isModelNotFoundError) {
          console.warn(
            `Model ${modelPath} is not supported or not found. Falling back to next model.`
          )
          break
        }

        if (isQuotaOrKeyError(response, errorText)) {
          console.warn(
            `Gemini API key index ${currentKeyIndex} failed (Status ${response.status}) on model ${modelPath}. Rotating to next key.`
          )
          rotateGeminiKey(keys.length)
          keyAttempts++
          continue
        }

        return response
      } catch (error) {
        console.error(
          `Network or fetch error with API key index ${currentKeyIndex} on model ${modelPath}:`,
          error
        )
        rotateGeminiKey(keys.length)
        keyAttempts++
      }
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

function rotateGeminiKey(keyCount: number) {
  currentKeyIndex = (currentKeyIndex + 1) % keyCount
}

export async function fetchGeminiEmbedding(text: string): Promise<number[]> {
  const keys = assertGeminiApiKeys()
  let keyAttempts = 0

  while (keyAttempts < keys.length) {
    const apiKey = keys[currentKeyIndex]
    const url = `https://generativelanguage.googleapis.com/v1/models/gemini-embedding-001:embedContent?key=${apiKey}`

    try {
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

        const estTokens = Math.ceil(text.length / 4)
        logRequest(currentKeyIndex, "models/gemini-embedding-001", estTokens)

        // Successful call: rotate key for round-robin
        rotateGeminiKey(keys.length)
        return data.embedding.values
      }

      const errorText = await response.clone().text()
      if (isQuotaOrKeyError(response, errorText)) {
        console.warn(
          `Gemini Embedding key index ${currentKeyIndex} failed. Rotating to next key.`
        )
        rotateGeminiKey(keys.length)
        keyAttempts++
        continue
      }
      throw new Error(
        `Embedding API error: ${response.statusText}. Details: ${errorText}`
      )
    } catch (error) {
      console.error(
        `Network or fetch error with embedding API key index ${currentKeyIndex}:`,
        error
      )
      rotateGeminiKey(keys.length)
      keyAttempts++
    }
  }

  throw new Error("All Gemini API keys exhausted or failed for embeddings.")
}

export async function fetchGeminiEmbeddingsBatch(texts: string[]): Promise<number[][]> {
  const keys = assertGeminiApiKeys()
  let keyAttempts = 0

  while (keyAttempts < keys.length) {
    const apiKey = keys[currentKeyIndex]
    const url = `https://generativelanguage.googleapis.com/v1/models/gemini-embedding-001:batchEmbedContents?key=${apiKey}`

    try {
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

        const totalEstTokens = texts.reduce(
          (acc, text) => acc + Math.ceil(text.length / 4),
          0
        )
        logRequest(currentKeyIndex, "models/gemini-embedding-001", totalEstTokens)

        // Successful call: rotate key for round-robin
        rotateGeminiKey(keys.length)
        return data.embeddings.map((emb) => emb.values)
      }

      const errorText = await response.clone().text()
      if (isQuotaOrKeyError(response, errorText)) {
        console.warn(
          `Gemini Batch Embedding key index ${currentKeyIndex} failed. Rotating to next key.`
        )
        rotateGeminiKey(keys.length)
        keyAttempts++
        continue
      }
      throw new Error(
        `Batch Embedding API error: ${response.statusText}. Details: ${errorText}`
      )
    } catch (error) {
      console.error(
        `Network or fetch error with batch embedding API key index ${currentKeyIndex}:`,
        error
      )
      rotateGeminiKey(keys.length)
      keyAttempts++
    }
  }

  throw new Error("All Gemini API keys exhausted or failed for batch embeddings.")
}
