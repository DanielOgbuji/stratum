import { describe, expect, it, vi, beforeEach, afterEach } from "vitest"
import { db } from "~/lib/db"
import {
  preload,
  addWavHeaderHelper,
  audioCache,
  preloadQueue,
  resetSpeechQueueForTesting,
} from "./speech-engine"

describe("speech-engine", () => {
  beforeEach(async () => {
    resetSpeechQueueForTesting()
    audioCache.clear()
    await db.speechCache.clear()
  })

  it("adds WAV header correctly", () => {
    // 8 bytes in base64: "c29tZXRoaW5n" = "something" (9 bytes)
    const base64Pcm = "c29tZXRoaW5n"
    const wavBytes = addWavHeaderHelper(base64Pcm, 24000)

    expect(wavBytes.length).toBe(44 + 9)
    // Check RIFF header signature
    const headerStr = Array.from(wavBytes.slice(0, 4))
      .map(b => String.fromCharCode(b))
      .join("")
    expect(headerStr).toBe("RIFF")
  })

  it("preloads all text for Gemini TTS", async () => {
    await preload("simple plain text with no math symbols")
    expect(preloadQueue.length).toBe(1)
    expect(preloadQueue[0]).toBe("simple plain text with no math symbols")
  })

  it("preloads math terms and formulas", async () => {
    // Should trigger preload because of '$' or math terms like 'matrix'
    await preload("solve the matrix $A$")
    expect(preloadQueue.length).toBe(1)
    expect(preloadQueue[0]).toBe("solve the matrix A")
  })
})
