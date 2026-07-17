import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { getEmbeddingsForBatch } from "./gemini-client"

describe("gemini-client getEmbeddingsForBatch", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url) => {
      if (url === "/api/embed") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            data: [
              { chunk: "text1", embedding: [0.1, 0.2, 0.3] },
              { chunk: "text2", embedding: [0.4, 0.5, 0.6] },
            ],
          }),
        })
      }
      return Promise.reject(new Error("Unknown route"))
    }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("should process batches via serverless endpoint", async () => {
    const results = await getEmbeddingsForBatch(["text1", "text2"])
    expect(results).toHaveLength(2)
    expect(results[0]).toEqual([0.1, 0.2, 0.3])
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })
})

