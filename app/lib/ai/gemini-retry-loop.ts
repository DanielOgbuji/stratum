import { handleAttemptError } from "~/lib/ai/gemini-pipeline-utils"

interface ExecuteWithRetryOpts {
  executeAttempt: (usePrunedHistory: boolean) => Promise<boolean | void>
  onRetry: () => void
  maxAttempts?: number
}

export async function executeWithRetry({
  executeAttempt,
  onRetry,
  maxAttempts = 2,
}: ExecuteWithRetryOpts): Promise<void> {
  let attempt = 0
  const state = { usePrunedHistory: false }

  while (attempt < maxAttempts) {
    try {
      await executeAttempt(state.usePrunedHistory)
      return
    } catch (error: unknown) {
      const result = handleAttemptError(error, attempt, state)
      if (result.retried) {
        onRetry()
        attempt++
        continue
      }
    }
  }
}
