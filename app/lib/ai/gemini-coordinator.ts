import { resolveKeyName } from "./gemini-keys"

export type GeminiModality = "chat" | "embed" | "speech"

export interface ExecuteParams<T> {
  modality: GeminiModality
  estimatedTokens: number
  fn: (
    apiKey: string,
    keyIndex: number,
    keyName: string,
    release: (actualTokens?: number) => void
  ) => Promise<T>
  maxRetries?: number
  baseDelayMs?: number
}

interface UsageRecord {
  time: number
  tokens: number
}

interface KeyTracker {
  keyIndex: number
  keyName: string
  key: string
  requests: Record<GeminiModality, number[]>
  tokens: Record<GeminiModality, UsageRecord[]>
  blockedUntil: Record<GeminiModality, number>
}

export class GeminiKeyCoordinator {
  private trackers: KeyTracker[] = []
  private keys: string[] = []

  constructor(keys: string[]) {
    this.keys = keys
    this.trackers = keys.map((key, index) => ({
      keyIndex: index,
      keyName: resolveKeyName(key, index),
      key,
      requests: { chat: [], embed: [], speech: [] },
      tokens: { chat: [], embed: [], speech: [] },
      blockedUntil: { chat: 0, embed: 0, speech: 0 },
    }))
  }

  // Get limits based on modality
  private getLimits(modality: GeminiModality) {
    switch (modality) {
      case "chat":
        return { rpm: 15, tpm: 1000000 }
      case "embed":
        return { rpm: 1500, tpm: 1000000 } // Free tier embedding limit is 1500 RPM, TPM is 1M
      case "speech":
        return { rpm: 3, tpm: 50000 }
    }
  }

  // Clears records older than 60 seconds
  private cleanStaleRecords(tracker: KeyTracker, modality: GeminiModality, now: number) {
    const limitTime = now - 60000
    tracker.requests[modality] = tracker.requests[modality].filter((t) => t > limitTime)
    tracker.tokens[modality] = tracker.tokens[modality].filter((u) => u.time > limitTime)
  }

  // Find wait time for a specific key and modality
  private getWaitTime(tracker: KeyTracker, modality: GeminiModality, estimatedTokens: number, now: number): number {
    if (tracker.blockedUntil[modality] > now) {
      return tracker.blockedUntil[modality] - now
    }

    this.cleanStaleRecords(tracker, modality, now)
    const { rpm, tpm } = this.getLimits(modality)

    const activeRequests = tracker.requests[modality]
    const activeTokens = tracker.tokens[modality].reduce((sum, u) => sum + u.tokens, 0)

    let rpmWait = 0
    if (activeRequests.length >= rpm) {
      const oldestRequest = activeRequests[0]
      rpmWait = Math.max(0, oldestRequest + 60000 - now + 50)
    }

    let tpmWait = 0
    if (activeTokens + estimatedTokens > tpm) {
      // Find oldest token records to release until we have enough capacity
      let accumulatedTokens = activeTokens
      const sortedTokens = [...tracker.tokens[modality]].sort((a, b) => a.time - b.time)
      
      for (const record of sortedTokens) {
        accumulatedTokens -= record.tokens
        if (accumulatedTokens + estimatedTokens <= tpm) {
          tpmWait = Math.max(0, record.time + 60000 - now + 50)
          break
        }
      }
      if (tpmWait === 0 && activeTokens > 0) {
        // Fallback wait if somehow we couldn't resolve
        tpmWait = 1000
      }
    }

    return Math.max(rpmWait, tpmWait)
  }

  private findAvailableKey(
    modality: GeminiModality,
    estimatedTokens: number,
    now: number
  ): { bestTracker: KeyTracker | null; minWaitTime: number } {
    let bestTracker: KeyTracker | null = null
    let minWaitTime = Infinity

    for (const tracker of this.trackers) {
      const waitTime = this.getWaitTime(tracker, modality, estimatedTokens, now)
      if (waitTime === 0) {
        if (!bestTracker || tracker.requests[modality].length < bestTracker.requests[modality].length) {
          bestTracker = tracker
        }
      } else {
        if (waitTime < minWaitTime) {
          minWaitTime = waitTime
        }
      }
    }

    return { bestTracker, minWaitTime }
  }

  private bookSlot(
    tracker: KeyTracker,
    modality: GeminiModality,
    estimatedTokens: number
  ): { key: string; keyIndex: number; keyName: string; release: (actualTokens?: number) => void } {
    const requestTime = Date.now()
    tracker.requests[modality].push(requestTime)
    const tokenRecord: UsageRecord = { time: requestTime, tokens: estimatedTokens }
    tracker.tokens[modality].push(tokenRecord)

    const release = (actualTokens?: number) => {
      if (actualTokens !== undefined) {
        tokenRecord.tokens = actualTokens
      }
    }

    return { key: tracker.key, keyIndex: tracker.keyIndex, keyName: tracker.keyName, release }
  }

  /**
   * Acquires a rate-limit slot from the key pool.
   * If all keys are rate-limited, yields and waits until a slot opens.
   */
  async acquireSlot(
    modality: GeminiModality,
    estimatedTokens = 1000
  ): Promise<{ key: string; keyIndex: number; keyName: string; release: (actualTokens?: number) => void }> {
    if (this.trackers.length === 0) {
      throw new Error("No Gemini API keys loaded in key coordinator.")
    }

    while (true) {
      const now = Date.now()
      const { bestTracker, minWaitTime } = this.findAvailableKey(modality, estimatedTokens, now)

      if (bestTracker) {
        return this.bookSlot(bestTracker, modality, estimatedTokens)
      }

      const sleepTime = Math.min(Math.max(50, minWaitTime), 60000)
      await new Promise((resolve) => setTimeout(resolve, sleepTime))
    }
  }

  /**
   * Returns cooldown info if all keys are rate-limited for a modality.
   * Returns null if at least one key is available.
   */
  getCooldownInfo(modality: GeminiModality): { allBlocked: boolean; earliestUnblockMs: number } | null {
    const now = Date.now()
    const blockedUntils = this.trackers
      .map((t) => t.blockedUntil[modality])
      .filter((t) => t > now)

    if (blockedUntils.length === 0) return null
    if (blockedUntils.length < this.trackers.length) return null

    return {
      allBlocked: true,
      earliestUnblockMs: Math.min(...blockedUntils),
    }
  }

  /**
   * Safe execution wrapper with automatic slot leasing, rate-limit waiting,
   * key rotation, and exponential backoff retry.
   */
  async execute<T>({
    modality,
    estimatedTokens,
    fn,
    maxRetries = 5,
    baseDelayMs = 1500,
  }: ExecuteParams<T>): Promise<T> {
    let attempts = 0
    while (attempts < maxRetries) {
      const { key, keyIndex, keyName, release } = await this.acquireSlot(modality, estimatedTokens)
      let released = false
      const safeRelease = (actualTokens?: number) => {
        if (!released) {
          release(actualTokens)
          released = true
        }
      }
      try {
        const result = await fn(key, keyIndex, keyName, safeRelease)
        safeRelease()
        return result
      } catch (error) {
        safeRelease(0)

        if (!isRateLimitError(error, modality)) {
          throw error
        }

        penalizeKey(this.trackers[keyIndex], modality)

        if (attempts >= maxRetries - 1) {
          throw error
        }

        const cooldown = this.getCooldownInfo(modality)
        const delay = getRetryDelay(cooldown, attempts, baseDelayMs)
        if (allBlocked(cooldown)) {
          logRateLimitWarningAllKeysExhausted(keyName, modality, delay, error)
        } else {
          logRateLimitWarningRotating(keyName, modality, delay, error)
        }
        await new Promise((r) => setTimeout(r, delay))
        attempts++
      }
    }
    throw new Error(`Execution failed after ${maxRetries} coordinated rate-limiting attempts.`)
  }
}

function isRateLimitError(err: unknown, modality: GeminiModality): boolean {
  const errorStr = String(err).toLowerCase()
  return (
    errorStr.includes("429") ||
    errorStr.includes("quota") ||
    errorStr.includes("rate limit") ||
    errorStr.includes("503") ||
    errorStr.includes("unavailable") ||
    errorStr.includes("high demand") ||
    (modality === "embed" && errorStr.includes("bad request"))
  )
}

function penalizeKey(tracker: KeyTracker | undefined, modality: GeminiModality): void {
  if (tracker) {
    tracker.blockedUntil[modality] = Date.now() + 60000
  }
}

function allBlocked(
  cooldown: { allBlocked: boolean; earliestUnblockMs: number } | null
): boolean {
  return cooldown?.allBlocked === true
}

function getRetryDelay(
  cooldown: { allBlocked: boolean; earliestUnblockMs: number } | null,
  attempts: number,
  baseDelayMs: number
): number {
  return allBlocked(cooldown)
    ? baseDelayMs * Math.pow(2, attempts)
    : Math.min(500, baseDelayMs)
}

function logRateLimitWarningAllKeysExhausted(
  keyName: string,
  modality: GeminiModality,
  delay: number,
  err: unknown
): void {
  console.warn(`Key ${keyName} rate limited on ${modality} — all keys exhausted. Retrying in ${delay}ms...`, err)
}

function logRateLimitWarningRotating(
  keyName: string,
  modality: GeminiModality,
  delay: number,
  err: unknown
): void {
  console.warn(`Key ${keyName} rate limited on ${modality}. Rotating to next key in ${delay}ms...`, err)
}
