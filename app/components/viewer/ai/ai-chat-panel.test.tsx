import { render, screen, fireEvent } from "@testing-library/react"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { AIChatPanel } from "./ai-chat-panel"
import type { ChatSession } from "~/lib/db"

beforeAll(() => {
  // Mock ResizeObserver which is missing in jsdom/happy-dom
  global.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  // Mock scrollIntoView which is missing in jsdom/happy-dom
  window.HTMLElement.prototype.scrollIntoView = vi.fn()
})

describe("AIChatPanel & Header New Chat button", () => {
  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
    messages: [
      {
        role: "model" as const,
        content: "Hello from mock AI",
        timestamp: new Date(),
      },
    ],
    inputText: "",
    setInputText: vi.fn(),
    isLoading: false,
    isListening: false,
    isTranscribing: false,
    speechEnabled: false,
    setSpeechEnabled: vi.fn(),
    isVoiceSupported: true,
    speechError: null,
    onToggleListening: vi.fn(),
    onCancelListening: vi.fn(),
    onStopListening: vi.fn(),
    onSendMessage: vi.fn(),
    onPageSelect: vi.fn(),
    onClearChat: vi.fn(),
    onQuickAction: vi.fn(),
    hasOutline: true,
    currentPage: 1,
    pinnedPages: [],
    onTogglePinPage: vi.fn(),
    pageCount: 10,
    outline: [],
    steps: [],
    currentStepIndex: 0,
    isAutoplayActive: false,
    autoplayProgress: 0,
    onNextStep: vi.fn(),
    onPrevStep: vi.fn(),
    onToggleAutoplay: vi.fn(),
    onExitStepper: vi.fn(),
    pdfDocument: null,
    activeVisualPages: [],
    toggleVisualPage: vi.fn(),
    referencedPages: [],
    onRemoveReferencedPage: vi.fn(),
    isEmbeddingIndexing: false,
    embeddingIndexedCount: 0,
    embeddingTotalCount: 10,
    sessions: [
      {
        id: "session-1",
        documentId: "fingerprint-1",
        title: "Session 1",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ] as ChatSession[],
    currentSessionId: "session-1",
    onNewSession: vi.fn(),
    onSwitchSession: vi.fn(),
    onDeleteSession: vi.fn(),
    onRenameSession: vi.fn(),
  }

  it("renders panel header content correctly", () => {
    render(<AIChatPanel {...defaultProps} />)
    expect(screen.getByText("Quester")).toBeInTheDocument()
  })

  it("triggers onNewSession when clicking New Chat icon button in header", () => {
    const onNewSession = vi.fn()
    render(<AIChatPanel {...defaultProps} onNewSession={onNewSession} />)

    // Find the Plus/New Chat button in the header by its title
    const headerNewChatBtn = screen.getByTitle("Start New Chat Session")
    expect(headerNewChatBtn).toBeInTheDocument()

    fireEvent.click(headerNewChatBtn)
    expect(onNewSession).toHaveBeenCalledTimes(1)
  })
})
