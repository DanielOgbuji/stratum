import type { ResponseJson } from "~/hooks/ai/use-ai-messages"
import {
  sanitizeJsonString,
  createGeminiContents,
  type ChatPart,
} from "~/lib/ai/quester-prompts"

export async function parseGeminiResponse(response: Response): Promise<ResponseJson> {
  if (!response.ok) {
    const errorText = typeof response.text === "function" ? await response.text() : ""
    throw new Error(`Gemini API error: ${response.statusText}. Details: ${errorText}`)
  }
  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text ?? ""
  console.debug(`[QuesterChat] Gemini raw parts text response:`, textResponse)
  try {
    const parsed = JSON.parse(sanitizeJsonString(textResponse || "{}")) as ResponseJson
    console.debug(`[QuesterChat] Gemini parsed response JSON successfully:`, parsed)
    return parsed
  } catch (error) {
    console.error("[QuesterChat] AI returned malformed JSON. Raw response:", textResponse, error)
    return {
      text: textResponse
        ? `AI returned a malformed response:\n\n${textResponse}`
        : "AI returned a malformed response.",
    }
  }
}

export function collectNewRetryPages(
  responseJson: ResponseJson,
  uniquePages: number[],
  pagesToCapture: number[],
  pageCount: number,
): { newPages: number[]; newImagePages: number[]; statusMessage: string; needRetry: boolean } {
  let needRetry = false
  let statusMessage = ""
  let newPages: number[] = []

  if (responseJson.requestPages && Array.isArray(responseJson.requestPages.pages)) {
    newPages = responseJson.requestPages.pages.filter(
      (p) => p >= 1 && p <= pageCount && !uniquePages.includes(p)
    )
    if (newPages.length > 0) {
      needRetry = true
      statusMessage += `*(Quester requested page(s) ${newPages.join(", ")} text for context: "${responseJson.requestPages.reason}". Fetching text...)*\n`
    }
  }

  const newImagePages: number[] = []
  if (responseJson.requestImage?.page) {
    const requestedPage = responseJson.requestImage.page
    if (!pagesToCapture.includes(requestedPage) && requestedPage >= 1 && requestedPage <= pageCount) {
      newImagePages.push(requestedPage)
      needRetry = true
      statusMessage += `*(Quester requested page ${requestedPage} image for visual inspection: "${responseJson.requestImage.reason}". Rendering page...)*\n`
    }
  }

  return { newPages, newImagePages, statusMessage, needRetry }
}

export function handleAttemptError(
  error: unknown,
  attempt: number,
  state: { usePrunedHistory: boolean },
): { retried: true } {
  const errorMsg = error instanceof Error ? error.message : String(error)
  const isRateLimit = errorMsg.includes("429") ||
    errorMsg.toLowerCase().includes("quota") ||
    errorMsg.toLowerCase().includes("rate limit")

  if (attempt === 0 && isRateLimit) {
    console.warn("[QuesterChat] Rate limit hit (429/quota). Pruning history, clearing memory, and retrying attempt 2...", error)
    state.usePrunedHistory = true
    return { retried: true }
  }
  throw error
}

export function buildGeminiRequestBody(
  recentMessages: { role: "user" | "model"; content: string }[],
  visualParts: ChatPart[],
  text: string,
  opts?: { systemInstruction?: string; contents?: ReturnType<typeof createGeminiContents>; instruction?: string; abortSignal?: AbortSignal },
): {
  method: "POST"
  signal: AbortSignal | undefined
  body: {
    contents: ReturnType<typeof createGeminiContents>
    systemInstruction: { parts: { text: string }[] }
    generationConfig: { responseMimeType: string; temperature: number }
  }
} {
  const contents = opts?.contents ?? createGeminiContents(recentMessages, text)
  const lastContent = contents[contents.length - 1]
  if (lastContent?.role === "user") {
    lastContent.parts.push(...visualParts)
  }
  return {
    method: "POST",
    signal: opts?.abortSignal ?? undefined,
    body: {
      contents,
      systemInstruction: {
        parts: [{ text: opts?.instruction ?? opts?.systemInstruction ?? "" }],
      },
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.4,
      },
    },
  }
}
