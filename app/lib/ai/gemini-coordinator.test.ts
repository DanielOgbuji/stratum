import { describe, it, expect, vi, beforeEach } from "vitest"
import { GeminiKeyCoordinator } from "./gemini-coordinator"

describe("GeminiKeyCoordinator", () => {
  const mockKeys = ["KEY_A", "KEY_B", "KEY_C"]

  beforeEach(() => {
    vi.useFakeTimers()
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

    activeSlots.forEach((s) => s.release())
  })

  it("should handle error retries and exponential backoff on 429", async () => {
    const coordinator = new GeminiKeyCoordinator(mockKeys)
    let callCounts = 0

    const failingFunc = vi.fn().mockImplementation(async (key, index) => {
      callCounts++
      if (callCounts < 3) {
        // Mock rate limit error
        throw new Error("429: Resource exhausted")
      }
      return "SUCCESS"
    })

    // Execute with retry
    const execPromise = coordinator.execute("chat", 1000, failingFunc, 3, 100)
    
    // Wait for slot triggers and backoff delays
    await vi.advanceTimersByTimeAsync(500)
    const result = await execPromise

    expect(result).toBe("SUCCESS")
    expect(failingFunc).toHaveBeenCalledTimes(3)
  })
})
