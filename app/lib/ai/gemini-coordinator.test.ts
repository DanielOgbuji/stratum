import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { GeminiKeyCoordinator } from "./gemini-coordinator"

describe("GeminiKeyCoordinator", () => {
  const mockKeys = ["KEY_A", "KEY_B", "KEY_C"]

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("should initialize with trackers matching keys count", async () => {
    const coordinator = new GeminiKeyCoordinator(mockKeys)
    const { key, keyIndex, keyName, release } = await coordinator.acquireSlot("chat", 1000)
    expect(key).toBe("KEY_A")
    expect(keyIndex).toBe(0)
    expect(keyName).toBe("Key 1")
    release()
  })

  it("should balance requests round-robin/least-used when multiple slots are open", async () => {
    const coordinator = new GeminiKeyCoordinator(mockKeys)
    
    // Acquire slot for Key 1
    const slot1 = await coordinator.acquireSlot("chat", 1000)
    expect(slot1.keyIndex).toBe(0)

    // Acquire slot for Key 2 (round-robin balancing since slot 1 is active/used)
    const slot2 = await coordinator.acquireSlot("chat", 1000)
    expect(slot2.keyIndex).toBe(1)

    // Acquire slot for Key 3
    const slot3 = await coordinator.acquireSlot("chat", 1000)
    expect(slot3.keyIndex).toBe(2)

    slot1.release()
    slot2.release()
    slot3.release()
  })

  it("should queue and delay requests when RPM limit is reached", async () => {
    const coordinator = new GeminiKeyCoordinator(["SINGLE_KEY"])
    
    // Acquire 15 slots (maximum chat RPM limit)
    const activeSlots = []
    for (let i = 0; i < 15; i++) {
      activeSlots.push(await coordinator.acquireSlot("chat", 1000))
    }

    // Next request should block
    let slotAcquired = false
    const promise = coordinator.acquireSlot("chat", 1000).then(() => {
      slotAcquired = true
    })

    // Assert it hasn't resolved immediately
    await vi.advanceTimersByTimeAsync(100)
    expect(slotAcquired).toBe(false)

    // Advance time past 60s window (stale records cleared)
    await vi.advanceTimersByTimeAsync(60000)
    await promise
    expect(slotAcquired).toBe(true)

    for (const s of activeSlots) s.release()
  })

  it("should handle error retries and exponential backoff on 429", async () => {
    const coordinator = new GeminiKeyCoordinator(mockKeys)
    let callCounts = 0

    const failingFunc = vi.fn().mockImplementation((_key, _index) => {
      callCounts++
      if (callCounts < 3) {
        // Mock rate limit error
        throw new Error("429: Resource exhausted")
      }
      return "SUCCESS"
    })

    // Execute with retry
    const execPromise = coordinator.execute({ modality: "chat", estimatedTokens: 1000, fn: failingFunc, maxRetries: 3, baseDelayMs: 100 })
    
    // Wait for slot triggers and backoff delays
    await vi.advanceTimersByTimeAsync(500)
    const result = await execPromise

    expect(result).toBe("SUCCESS")
    expect(failingFunc).toHaveBeenCalledTimes(3)
  })

  it("should penalize and block rate-limited keys, routing to healthy ones", async () => {
    const coordinator = new GeminiKeyCoordinator(["KEY_A", "KEY_B"])
    
    const fnA = vi.fn().mockRejectedValueOnce(new Error("429 Resource exhausted"))
    const fnB = vi.fn().mockResolvedValue("SUCCESS_B")

    // First call uses KEY_A, fails, and gets blocked
    await expect(coordinator.execute({ modality: "chat", estimatedTokens: 1000, fn: fnA, maxRetries: 1 })).rejects.toThrow()

    // Second call should choose KEY_B because KEY_A is blocked
    const result = await coordinator.execute({ modality: "chat", estimatedTokens: 1000, fn: fnB, maxRetries: 1 })
    expect(result).toBe("SUCCESS_B")
    expect(fnA).toHaveBeenCalledTimes(1)
    expect(fnB).toHaveBeenCalledTimes(1)
  })

  it("should recognize 400 Bad Request as rate limit during embed", async () => {
    vi.useRealTimers()
    const coordinator = new GeminiKeyCoordinator(["KEY_A", "KEY_B"])
    let attempt = 0
    const fn = vi.fn().mockImplementation((_key) => {
      attempt++
      if (attempt === 1) {
        throw new Error("400 Bad Request (Quota limit reached)")
      }
      return "SUCCESS"
    })

    const result = await coordinator.execute({ modality: "embed", estimatedTokens: 1000, fn, maxRetries: 2, baseDelayMs: 100 })
    expect(result).toBe("SUCCESS")
    expect(fn).toHaveBeenCalledTimes(2)
  })
})
