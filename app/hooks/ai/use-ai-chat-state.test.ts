import { renderHook, act } from "@testing-library/react"
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest"
import { useAiChatState, isMathQuery } from "./use-ai-chat-state"
import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer"

// Mock sub-hooks to avoid network/DB dependencies in this unit test
vi.mock("~/hooks/ai/use-pdf-embeddings", () => ({
  usePdfEmbeddings: vi.fn(() => ({
    isIndexing: false,
    indexedCount: 0,
    totalCount: 0,
    searchVectors: vi.fn(async () => []),
  })),
}))

vi.mock("~/hooks/use-speech", () => ({
  useSpeech: vi.fn(() => ({
    isSupported: true,
    isListening: false,
    isTranscribing: false,
    speechError: null,
    startListening: vi.fn(),
    stopListening: vi.fn(),
    speak: vi.fn(),
    stopSpeaking: vi.fn(),
  })),
}))

vi.mock("~/hooks/viewer/use-pdf-text", () => ({
  usePdfText: vi.fn(() => ({
    extractPageText: vi.fn(async () => "Mock Page Text"),
    searchPages: vi.fn(async () => []),
  })),
}))

vi.mock("~/hooks/ai/use-ai-history-db", () => ({
  useAiHistoryDb: vi.fn(() => ({
    loadHistory: vi.fn(async () => []),
    saveMessage: vi.fn(),
    clearSessionHistory: vi.fn(),
    loadSessions: vi.fn(async () => []),
    createSession: vi.fn(async (docId, title, id) => ({
      id: id || "mock-session-id",
      documentId: docId,
      title,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })),
    deleteSession: vi.fn(),
    renameSession: vi.fn(),
  })),
}))

describe("isMathQuery", () => {
  it("detects math keywords", () => {
    expect(isMathQuery("solve the formula")).toBe(true)
    expect(isMathQuery("explain the integration")).toBe(true)
    expect(isMathQuery("what is a matrix?")).toBe(true)
  })

  it("detects math symbols", () => {
    expect(isMathQuery("what is a^2 + b_3?")).toBe(true)
    expect(isMathQuery("x = y * z")).toBe(true)
  })

  it("returns false for non-math queries", () => {
    expect(isMathQuery("hello how are you?")).toBe(false)
    expect(isMathQuery("turn the page please")).toBe(false)
  })
})

describe("useAiChatState", () => {
  const mockPdf: Partial<PDFDocumentProxy> = {
    numPages: 5,
    getPage: vi.fn(),
    getOutline: vi.fn(async () => []),
    getDestination: vi.fn(),
    getPageIndex: vi.fn(),
  }

  const fingerprint = "mock-fingerprint"
  const onPageSelect = vi.fn()

  it("initializes with default state", () => {
    const { result } = renderHook(() =>
      useAiChatState({
        pdfDocument: mockPdf as PDFDocumentProxy,
        documentFingerprint: fingerprint,
        currentPage: 1,
        pageCount: 5,
        outline: [],
        onPageSelect,
      })
    )

    expect(result.current.inputText).toBe("")
    expect(result.current.pinnedPages).toEqual([])
    expect(result.current.activeVisualPages).toEqual([])
  })

  it("toggles pinned pages correctly", () => {
    const { result } = renderHook(() =>
      useAiChatState({
        pdfDocument: mockPdf as PDFDocumentProxy,
        documentFingerprint: fingerprint,
        currentPage: 1,
        pageCount: 5,
        outline: [],
        onPageSelect,
      })
    )

    act(() => {
      result.current.togglePinPage(3)
    })
    expect(result.current.pinnedPages).toEqual([3])

    act(() => {
      result.current.togglePinPage(3)
    })
    expect(result.current.pinnedPages).toEqual([])
  })

  it("toggles visual pages correctly", () => {
    const { result } = renderHook(() =>
      useAiChatState({
        pdfDocument: mockPdf as PDFDocumentProxy,
        documentFingerprint: fingerprint,
        currentPage: 1,
        pageCount: 5,
        outline: [],
        onPageSelect,
      })
    )

    act(() => {
      result.current.toggleVisualPage(2)
    })
    expect(result.current.activeVisualPages).toEqual([2])

    act(() => {
      result.current.toggleVisualPage(2)
    })
    expect(result.current.activeVisualPages).toEqual([])
  })
})

