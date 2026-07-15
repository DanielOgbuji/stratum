import { GeminiError } from "~/lib/gemini-error"

export async function tryModels<T>(
  models: string[],
  fn: (model: string) => Promise<T>,
  label = "models"
): Promise<T> {
  for (const model of models) {
    try {
      return await fn(model)
    } catch (error) {
      if (error instanceof GeminiError && error.isModelNotFound) continue
      throw error
    }
  }
  throw new Error(`All Gemini ${label} exhausted or failed.`)
}
