import { renderHook, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { usePdfEmbeddings } from "./use-pdf-embeddings"
import { db } from "~/lib/db"
import { fetchGeminiEmbedding } from "~/lib/ai/gemini-client"
import type { PDFDocumentProxy, PDFPageProxy } from "~/hooks/use-stratum-viewer"

vi.mock("~/lib/ai/gemini-client", () => ({
  assertGeminiApiKeys: vi.fn(),
  fetchGeminiEmbedding: vi.fn(async () => [1.0, 0.0, 0.0]),
  fetchGeminiEmbeddingsBatch: vi.fn(async (texts: string[]) =>
    texts.map(() => [1.0, 0.0, 0.0])
  ),
  getGeminiApiKeys: vi.fn(() => Array(10).fill("mock-key")),
  geminiCoordinator: { execute: vi.fn(() => Promise.reject(new Error("mock: no api key"))) },
}))

describe("usePdfEmbeddings", () => {
  afterEach(async () => {
    vi.restoreAllMocks()
    await db.vectorCache.clear()
  })

  it("lazily embeds requested pages on demand via ensureEmbeddings", async () => {
    const pageText = "This is a test page about conduction heat transfer."
    const mockPage: Partial<PDFPageProxy> = {
      getTextContent: vi.fn(async () => ({
        items: [{ str: "This is a test page about conduction heat transfer." }],
      })),
      getViewport: vi.fn(() => ({
        width: 100,
        height: 150,
        scale: 1,
        rotation: 0,
      })),
      render: vi.fn(() => ({ promise: Promise.resolve(), cancel: vi.fn() })),
    }

    const mockPdf: Partial<PDFDocumentProxy> = {
      numPages: 3,
      getPage: vi.fn(async () => mockPage as PDFPageProxy),
      getOutline: vi.fn(async () => null),
      getDestination: vi.fn(async () => null),
      getPageIndex: vi.fn(async () => -1),
    }

    const fingerprint = "test-pdf-fingerprint"

    const { result } = renderHook(() =>
      usePdfEmbeddings(mockPdf as PDFDocumentProxy, fingerprint)
    )

    // Initially no pages are embedded (no background indexing)
    await waitFor(() => expect(result.current.indexedCount).toBe(0))
    expect(result.current.totalCount).toBe(3)

    // Lazily embed page 1 only
    await result.current.ensureEmbeddings([1])

    // Check the DB was populated
    const cachedAfter = await db.vectorCache.toArray()
    expect(cachedAfter.length).toBe(1)

    await waitFor(() => expect(result.current.indexedCount).toBe(1))

    // Check database
    const cached = await db.vectorCache.toArray()
    expect(cached.length).toBe(1)
    expect(cached[0].documentId).toBe(fingerprint)
    expect(cached[0].pageNumber).toBe(1)
    expect(cached[0].text).toBe(pageText)
    expect(cached[0].vector).toEqual([1.0, 0.0, 0.0])

    // Embed pages 2 and 3 (one already cached, two new)
    await result.current.ensureEmbeddings([2, 3])
    await waitFor(() => expect(result.current.indexedCount).toBe(3))
  })

  it("performs semantic cosine similarity search", async () => {
    const fingerprint = "search-pdf-fingerprint"
    // Pre-populate DB
    await db.vectorCache.bulkAdd([
      {
        documentId: fingerprint,
        pageNumber: 1,
        text: "page one about conduction",
        vector: [1.0, 0.0, 0.0],
        updatedAt: Date.now(),
      },
      {
        documentId: fingerprint,
        pageNumber: 2,
        text: "page two about convection",
        vector: [0.0, 1.0, 0.0],
        updatedAt: Date.now(),
      },
    ])

    const mockPdf: Partial<PDFDocumentProxy> = {
      numPages: 2,
      getPage: vi.fn(),
      getOutline: vi.fn(async () => null),
      getDestination: vi.fn(async () => null),
      getPageIndex: vi.fn(async () => -1),
    }

    const { result } = renderHook(() =>
      usePdfEmbeddings(mockPdf as PDFDocumentProxy, fingerprint)
    )

    // Mock query embedding: close to page 2 vector [0.6, 0.8, 0.0] (both pass the 0.3 threshold)
    vi.mocked(fetchGeminiEmbedding).mockResolvedValueOnce([0.6, 0.8, 0.0])

    const pages = await result.current.searchVectors("convection query")

    // Page 2 should be the top match
    expect(pages).toEqual([2, 1])
  })
})
