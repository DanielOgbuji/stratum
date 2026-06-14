export class GeminiError extends Error {
  isModelNotFound: boolean
  isQuota: boolean

  constructor(message: string, code: "MODEL_NOT_FOUND" | "QUOTA_EXHAUSTED" | "API_ERROR") {
    super(message)
    this.name = "GeminiError"
    this.isModelNotFound = code === "MODEL_NOT_FOUND"
    this.isQuota = code === "QUOTA_EXHAUSTED" || code === "API_ERROR"
  }
}

export function isGeminiError(err: unknown): err is GeminiError {
  return err instanceof GeminiError
}
