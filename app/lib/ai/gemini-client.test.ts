import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { getEmbeddingsForBatch } from "./gemini-client"

// Mock the huggingface/transformers dependency dynamically
vi.mock("@huggingface/transformers", () => ({
  pipeline: vi.fn().mockResolvedValue((_text: string) => {
    return {
      data: new Float32Array([0.1, 0.2, 0.3]),
    }
  }),
  env: {
    allowLocalModels: true,
  },
}))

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

  it("should process batches successfully", async () => {
    // When browser model is not ready, it goes 100% to serverless
    const results = await getEmbeddingsForBatch(["text1", "text2"])
    expect(results).toHaveLength(2)
    expect(results[0]).toEqual([0.1, 0.2, 0.3])
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })
})
