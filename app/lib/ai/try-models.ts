export async function tryModels<T>(
  models: string[],
  fn: (model: string) => Promise<T>,
  label = "models"
): Promise<T> {
  for (const model of models) {
    try {
      return await fn(model)
    } catch (err: any) {
      if (err.isModelNotFound) continue
      throw err
    }
  }
  throw new Error(`All Gemini ${label} exhausted or failed.`)
}
