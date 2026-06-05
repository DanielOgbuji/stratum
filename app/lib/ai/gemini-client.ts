let currentKeyIndex = 0

type GeminiRequestOptions = Omit<RequestInit, "headers" | "body"> & {
  body: object
  headers?: Record<string, string>
}

export const GEMINI_MODELS = [
  "models/gemini-3.1-flash-lite:generateContent",
  "models/gemini-2.5-flash:generateContent",
  "models/gemini-2.0-flash:generateContent",
  "models/gemini-2.5-flash-lite:generateContent",
  "models/gemini-2.0-flash-lite:generateContent",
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
    const url = `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${apiKey}`

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "models/text-embedding-004",
          content: {
            parts: [{ text }],
          },
        }),
      })

      if (response.ok) {
        const data = (await response.json()) as {
          embedding: { values: number[] }
        }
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
