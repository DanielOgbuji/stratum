import { renderHook, act, waitFor } from "@testing-library/react"
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest"
import { useAiChatState, isMathQuery } from "./use-ai-chat-state"
import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer"
import { db } from "~/lib/db"
import {
  fetchGeminiContent,
} from "~/lib/ai/gemini-client"
import { gatherChatContext } from "~/lib/ai/chat-context"

const noopResolve = () => {} // eslint-disable-line @typescript-eslint/no-empty-function -- placeholder for resolveFetch

// API boundary mocks (external systems — the only acceptable module mocks)
vi.mock("~/lib/ai/gemini-client", () => ({
  assertGeminiApiKeys: vi.fn(),
  fetchGeminiContent: vi.fn(),
  getActiveAiInfo: vi.fn(() => ({ model: "test-model", keyName: "test-key" })),
  getGeminiApiKeys: vi.fn(() => Array(10).fill("mock-key") as string[]),
  geminiCoordinator: { execute: vi.fn(() => Promise.reject(new Error("mock: no api key"))) },
}))

vi.mock("~/lib/ai/chat-context", () => ({
  gatherChatContext: vi.fn(),
  getOrBuildPageEmbeddings: vi.fn(() => Promise.resolve()),
  semanticSearchPages: vi.fn(() => Promise.resolve([])),
}))

vi.mock("~/hooks/viewer/use-pdf-text", () => ({
  usePdfText: vi.fn(() => ({
    extractPageText: vi.fn(() => null),
    searchPages: vi.fn(() => [] as { page: number; score: number }[]),
  })),
}))

function mockBrowserApis() {
  const MockSpeechRecognition = vi.fn(() => ({
    continuous: false,
    interimResults: false,
    lang: "",
    onresult: null,
    onerror: null,
    onend: null,
    start: vi.fn(),
    stop: vi.fn(),
    abort: vi.fn(),
  }))
  Object.defineProperty(window, "SpeechRecognition", {
    value: MockSpeechRecognition,
    configurable: true,
  })

  const mockUtterance = vi.fn()
  Object.defineProperty(window, "speechSynthesis", {
    value: {
      speak: vi.fn(),
      cancel: vi.fn(),
      getVoices: vi.fn().mockReturnValue([]),
      pending: false,
      speaking: false,
    },
    configurable: true,
    writable: true,
  })
  Object.defineProperty(window, "SpeechSynthesisUtterance", {
    value: mockUtterance,
    configurable: true,
    writable: true,
  })

  const mockAudio = vi.fn().mockImplementation(() => ({
    src: "",
    play: vi.fn().mockResolvedValue(undefined),
    pause: vi.fn(),
    onended: null,
    onerror: null,
  }))
  Object.defineProperty(window, "Audio", {
    value: mockAudio,
    configurable: true,
    writable: true,
  })
}

async function resetDb() {
  if (db.isOpen()) {
    await Promise.all([
      db.chatSessions.clear(),
      db.chatHistory.clear(),
      db.config.clear(),
    ])
  }
}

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

describe("useAiChatState (behavior)", () => {
  const mockPdf: Partial<PDFDocumentProxy> = {
    numPages: 5,
    getPage: vi.fn(),
    getOutline: vi.fn(() => Promise.resolve([])),
    getDestination: vi.fn(),
    getPageIndex: vi.fn(),
  }
  const onPageSelect = vi.fn()

  beforeEach(async () => {
    mockBrowserApis()
    await resetDb()
    vi.clearAllMocks()
    vi.mocked(gatherChatContext).mockResolvedValue({
      uniquePages: [],
      contextText: "",
      visualParts: [],
      filteredOutline: [],
      pagesToCapture: [],
      searchTimedOut: false,
    })
    vi.mocked(fetchGeminiContent).mockResolvedValue({
      ok: true,
      json: () => ({
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify({ text: "Test response" }) }],
            },
          },
        ],
      }),
    } as unknown as Response)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("creates a session and initializes with welcome message", async () => {
    const { result } = renderHook(() =>
      useAiChatState({
        pdfDocument: mockPdf as PDFDocumentProxy,
        documentFingerprint: "test-fp-init",
        currentPage: 1,
        pageCount: 5,
        outline: [],
        onPageSelect,
      })
    )

    await waitFor(() => {
      expect(result.current.currentSessionId).not.toBeNull()
    })

    expect(result.current.sessions).toHaveLength(1)
    expect(result.current.messages).toHaveLength(1)
    expect(result.current.messages[0].role).toBe("model")
    expect(result.current.messages[0].content).toContain("Quester")
    expect(result.current.inputText).toBe("")
  })

  it("saves message to IndexedDB on send", async () => {
    const fingerprint = "test-fp-send"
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

    await waitFor(() => {
      expect(result.current.currentSessionId).not.toBeNull()
    })

    const sessionId = result.current.currentSessionId
    if (sessionId == null) throw new Error("expected sessionId")
    // sessionId: string (narrowed)

    await act(async () => {
      await result.current.sendMessage("Hello Quester")
    })

    // Should have user message + model response
    expect(result.current.messages.length).toBeGreaterThanOrEqual(2)
    expect(result.current.messages[1].role).toBe("user")
    expect(result.current.messages[1].content).toBe("Hello Quester")

    // Verify persistence in IndexedDB
    const savedMessages = await db.chatHistory
      .where("sessionId")
      .equals(sessionId)
      .sortBy("timestamp")
    expect(savedMessages.length).toBeGreaterThanOrEqual(2)
    expect(savedMessages[0].role).toBe("user")
    expect(savedMessages[0].content).toBe("Hello Quester")
  })

  it("switching sessions loads previous messages", async () => {
    const fingerprint = "test-fp-switch"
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

    await waitFor(() => {
      expect(result.current.currentSessionId).not.toBeNull()
    })

    const sessionIdA = result.current.currentSessionId
    if (sessionIdA == null) throw new Error("expected sessionIdA")
    // sessionIdA: string (narrowed)

    // Send a message in session A
    await act(async () => {
      await result.current.sendMessage("Message in session A")
    })

    expect(result.current.messages.length).toBeGreaterThanOrEqual(2)

    // Create new session B
    await act(async () => {
      await result.current.createNewSession()
    })

    await waitFor(() => {
      expect(result.current.currentSessionId).not.toBe(sessionIdA)
    })

    // Session B should only have welcome message
    expect(result.current.messages).toHaveLength(1)

    // Switch back to session A
    result.current.switchSession(sessionIdA)

    await waitFor(() => {
      expect(result.current.currentSessionId).toBe(sessionIdA)
      expect(result.current.messages.length).toBeGreaterThanOrEqual(2)
    })

    // Verify messages from session A are restored (welcome msg not persisted)
    expect(result.current.messages[0].content).toBe("Message in session A")
    expect(result.current.messages[1].content).toBe("Test response")
  })

  it("triggers stepper when response contains steps", async () => {
    vi.mocked(fetchGeminiContent).mockResolvedValue({
      ok: true,
      json: () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    text: "Here are the steps",
                    steps: [
                      { page: 3, highlight: "key section", explanation: "Look here" },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
    } as unknown as Response)

    const { result } = renderHook(() =>
      useAiChatState({
        pdfDocument: mockPdf as PDFDocumentProxy,
        documentFingerprint: "test-fp-steps",
        currentPage: 1,
        pageCount: 5,
        outline: [],
        onPageSelect,
      })
    )

    await waitFor(() => {
      expect(result.current.currentSessionId).not.toBeNull()
    })

    // Disable speech so stepper activates directly (not via onSpeakEnd)
    act(() => { result.current.setSpeechEnabled(false) })

    await act(async () => {
      await result.current.sendMessage("Show me steps")
    })

    // Stepper should have activated with steps
    expect(result.current.steps).toHaveLength(1)
    expect(result.current.steps[0].page).toBe(3)
  })

  it("does not call TTS when speech is disabled", async () => {
    const { result } = renderHook(() =>
      useAiChatState({
        pdfDocument: mockPdf as PDFDocumentProxy,
        documentFingerprint: "test-fp-no-speech",
        currentPage: 1,
        pageCount: 5,
        outline: [],
        onPageSelect,
      })
    )

    await waitFor(() => {
      expect(result.current.currentSessionId).not.toBeNull()
    })

    // Disable speech
    act(() => {
      result.current.setSpeechEnabled(false)
    })
    expect(result.current.speechEnabled).toBe(false)

    await act(async () => {
      await result.current.sendMessage("No speech please")
    })

    // Speech synthesis should not have been called
    // eslint-disable-next-line @typescript-eslint/unbound-method -- test assertion on spy
    expect(window.speechSynthesis.speak).not.toHaveBeenCalled()
  })

  it("toggles pin page correctly", () => {
    const { result } = renderHook(() =>
      useAiChatState({
        pdfDocument: mockPdf as PDFDocumentProxy,
        documentFingerprint: "test-fp-pin",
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

  it("toggles visual page correctly", () => {
    const { result } = renderHook(() =>
      useAiChatState({
        pdfDocument: mockPdf as PDFDocumentProxy,
        documentFingerprint: "test-fp-visual",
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

  it("aborts generation correctly", async () => {
    const { result } = renderHook(() =>
      useAiChatState({
        pdfDocument: mockPdf as PDFDocumentProxy,
        documentFingerprint: "test-fp-abort",
        currentPage: 1,
        pageCount: 5,
        outline: [],
        onPageSelect,
      })
    )

    await waitFor(() => {
      expect(result.current.currentSessionId).not.toBeNull()
    })

    let resolveFetch: (value: Response) => void = noopResolve
    const fetchPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve
    })
    vi.mocked(fetchGeminiContent).mockReturnValue(fetchPromise)

    let sendPromise!: Promise<void>
    act(() => {
      sendPromise = result.current.sendMessage("long running query")
    })

    await waitFor(() => {
      expect(result.current.isLoading).toBe(true)
    })

    act(() => {
      result.current.abortGeneration()
    })

    // Resolve the promise so that the act() call can settle
    resolveFetch({
      ok: false,
      status: 499,
      statusText: "Client Closed Request",
      json: () => ({}),
    } as unknown as Response)

    await sendPromise

    expect(result.current.isLoading).toBe(false)
  })

  it("reverts to a message and deletes subsequent history", async () => {
    const { result } = renderHook(() =>
      useAiChatState({
        pdfDocument: mockPdf as PDFDocumentProxy,
        documentFingerprint: "test-fp-revert",
        currentPage: 1,
        pageCount: 5,
        outline: [],
        onPageSelect,
      })
    )

    await waitFor(() => {
      expect(result.current.currentSessionId).not.toBeNull()
    })

    const sessionId = result.current.currentSessionId
    if (sessionId == null) throw new Error("expected sessionId")
    // sessionId: string (narrowed)

    // Send a couple of messages
    await act(async () => {
      await result.current.sendMessage("First message")
    })

    await act(async () => {
      await result.current.sendMessage("Second message")
    })

    expect(result.current.messages).toHaveLength(5)

    // Revert to "First message" (index 1)
    await act(async () => {
      await result.current.revertToMessage(1)
    })

    // Input text should be set back to "First message"
    expect(result.current.inputText).toBe("First message")

    // Messages after index 1 (exclusive) should be deleted, so we should only have messages[0] (welcome message)
    expect(result.current.messages).toHaveLength(1)
    expect(result.current.messages[0].role).toBe("model")

    // Verify DB reflects deletion
    const savedMessages = await db.chatHistory
      .where("sessionId")
      .equals(sessionId)
      .sortBy("timestamp")
    expect(savedMessages).toHaveLength(0)
  })
})
