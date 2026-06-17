import { db } from "~/lib/db"
import { resolveKeyName } from "./gemini-keys"

export type GeminiModality = "chat" | "embed" | "speech"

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
      let bestTracker: KeyTracker | null = null
      let minWaitTime = Infinity

      // 1. Try to find a key with 0 wait time
      for (const tracker of this.trackers) {
        const waitTime = this.getWaitTime(tracker, modality, estimatedTokens, now)
        if (waitTime === 0) {
          // Found an available key immediately. Balance across keys using least requests.
          if (!bestTracker || tracker.requests[modality].length < bestTracker.requests[modality].length) {
            bestTracker = tracker
          }
        } else {
          if (waitTime < minWaitTime) {
            minWaitTime = waitTime
          }
        }
      }

      // 2. If a slot is open, book it immediately (pre-allocation)
      if (bestTracker) {
        const keyIndex = bestTracker.keyIndex
        const keyName = bestTracker.keyName
        const key = bestTracker.key

        // Pre-allocate slots to prevent race conditions in parallel executions
        const requestTime = Date.now()
        bestTracker.requests[modality].push(requestTime)
        const tokenRecord: UsageRecord = { time: requestTime, tokens: estimatedTokens }
        bestTracker.tokens[modality].push(tokenRecord)

        const release = (actualTokens?: number) => {
          if (actualTokens !== undefined) {
            tokenRecord.tokens = actualTokens
          }
        }

        return { key, keyIndex, keyName, release }
      }

      // 3. If no slot is open, wait for the shortest time a slot opens, then retry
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
  async execute<T>(
    modality: GeminiModality,
    estimatedTokens: number,
    fn: (
      apiKey: string,
      keyIndex: number,
      keyName: string,
      release: (actualTokens?: number) => void
    ) => Promise<T>,
    maxRetries = 5,
    baseDelayMs = 1500
  ): Promise<T> {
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
        // Successful call: ensure slot is released with default/estimated count if not already done
        safeRelease()
        return result
      } catch (err) {
        safeRelease(0)

        const errorStr = String(err).toLowerCase()
        const isRateLimit =
          errorStr.includes("429") ||
          errorStr.includes("quota") ||
          errorStr.includes("rate limit") ||
          errorStr.includes("503") ||
          errorStr.includes("unavailable") ||
          errorStr.includes("high demand") ||
          (modality === "embed" && errorStr.includes("bad request")) // API returns 400 bad request for quota on embedding

        if (isRateLimit) {
          // Penalize the key: block it for 60 seconds from being selected
          const tracker = this.trackers[keyIndex]
          if (tracker) {
            tracker.blockedUntil[modality] = Date.now() + 60000
          }

          if (attempts < maxRetries - 1) {
            // Use a short fixed delay when fresh keys are available;
            // only exponential backoff when all keys are exhausted
            const cooldown = this.getCooldownInfo(modality)
            const allBlocked = cooldown && cooldown.allBlocked
            const delay = allBlocked
              ? baseDelayMs * Math.pow(2, attempts)
              : Math.min(500, baseDelayMs)
            if (delay > 500) {
              console.warn(`Key ${keyName} rate limited on ${modality} — all keys exhausted. Retrying in ${delay}ms...`, err)
            } else {
              console.warn(`Key ${keyName} rate limited on ${modality}. Rotating to next key in ${delay}ms...`, err)
            }
            await new Promise((r) => setTimeout(r, delay))
            attempts++
          } else {
            throw err
          }
        } else {
          throw err
        }
      }
    }
    throw new Error(`Execution failed after ${maxRetries} coordinated rate-limiting attempts.`)
  }
}
