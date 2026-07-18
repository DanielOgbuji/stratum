import { render, screen, fireEvent } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { AIChatPanel } from "./ai-chat-panel"
import type { ChatSession, Step } from "~/lib/db"

beforeAll(() => {
  global.ResizeObserver = class ResizeObserver {
    observe() {} // eslint-disable-line @typescript-eslint/no-empty-function -- mock ResizeObserver
    unobserve() {} // eslint-disable-line @typescript-eslint/no-empty-function -- mock ResizeObserver
    disconnect() {} // eslint-disable-line @typescript-eslint/no-empty-function -- mock ResizeObserver
  }

  window.HTMLElement.prototype.scrollIntoView = vi.fn()
})

const baseProps = {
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
  steps: [] as Step[],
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
  sessions: [
    {
      id: "session-1",
      documentId: "fingerprint-1",
      title: "Session 1",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
    {
      id: "session-2",
      documentId: "fingerprint-1",
      title: "Session 2",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
  ] as ChatSession[],
  currentSessionId: "session-1",
  onNewSession: vi.fn(),
  onSwitchSession: vi.fn(),
  onDeleteSession: vi.fn(),
  onRenameSession: vi.fn(),
  onAbort: vi.fn(),
  replyLevel: "default" as const,
  onReplyLevelChange: vi.fn(),
  indexingProgress: 100,
  indexingComplete: true,
  contextSnippets: [],
  onRemoveContextSnippet: vi.fn(),
}

describe("AIChatPanel", () => {
  it("renders panel header with Quester title", () => {
    render(<AIChatPanel {...baseProps} />)
    expect(screen.getByText("Quester")).toBeInTheDocument()
  })

  it("triggers onNewSession when clicking New Chat icon button in header", () => {
    const onNewSession = vi.fn()
    render(<AIChatPanel {...baseProps} onNewSession={onNewSession} />)
    const headerNewChatBtn = screen.getByTitle("Start New Chat Session")
    expect(headerNewChatBtn).toBeInTheDocument()
    fireEvent.click(headerNewChatBtn)
    expect(onNewSession).toHaveBeenCalledTimes(1)
  })

  it("renders empty messages state when messages array is empty", () => {
    render(<AIChatPanel {...baseProps} messages={[]} />)
    expect(screen.getByText("Quester")).toBeInTheDocument()
  })

  it("shows stepper footer when steps are provided", () => {
    const steps = [{ page: 1, highlight: "test", explanation: "Step 1" }]
    render(<AIChatPanel {...baseProps} steps={steps} currentStepIndex={0} />)
    expect(screen.getByText("Step 1")).toBeInTheDocument()
  })

  it("shows listening panel when isListening is true", () => {
    render(<AIChatPanel {...baseProps} isListening={true} />)
    expect(screen.getByText("Listening...")).toBeInTheDocument()
  })

  it("shows listening panel when isTranscribing is true", () => {
    render(<AIChatPanel {...baseProps} isTranscribing={true} />)
    expect(screen.getByText("Transcribing voice...")).toBeInTheDocument()
  })

  it("shows speech error banner when speechError is set", () => {
    const errorMsg = "Microphone access denied"
    render(<AIChatPanel {...baseProps} speechError={errorMsg} />)
    expect(screen.getByText(errorMsg)).toBeInTheDocument()
  })

  it("renders history tab with session list", async () => {
    render(<AIChatPanel {...baseProps} />)
    const user = userEvent.setup()
    await user.click(screen.getByText("History"))
    expect(screen.getByText("Sessions")).toBeInTheDocument()
    expect(screen.getByText("Session 1")).toBeInTheDocument()
    expect(screen.getByText("Session 2")).toBeInTheDocument()
  })

  it("calls onSwitchSession when clicking a session in history", async () => {
    const onSwitchSession = vi.fn()
    render(<AIChatPanel {...baseProps} onSwitchSession={onSwitchSession} />)
    const user = userEvent.setup()
    await user.click(screen.getByText("History"))
    await user.click(screen.getByText("Session 2"))
    expect(onSwitchSession).toHaveBeenCalledWith("session-2")
  })

  it("switches back to chat tab after clicking a session", async () => {
    render(<AIChatPanel {...baseProps} />)
    const user = userEvent.setup()
    await user.click(screen.getByText("History"))
    await user.click(screen.getByText("Session 1"))
    expect(screen.getByText("Chat")).toBeTruthy()
  })

  it("calls onSendMessage when form is submitted with text", () => {
    const onSendMessage = vi.fn()
    render(
      <AIChatPanel
        {...baseProps}
        inputText="test query"
        onSendMessage={onSendMessage}
      />
    )
    const editor = screen.getByRole("textbox")
    expect(editor).toBeInTheDocument()
    expect(editor).toHaveAttribute("aria-placeholder", "Ask AI or type @ to pin...")
    const form = editor.closest("form")
    expect(form).not.toBeNull()
    if (!form) return
    fireEvent.submit(form)
    expect(onSendMessage).toHaveBeenCalledWith("test query", "test query", undefined)
  })

  it("renders user messages in the message list", () => {
    const messages = [
      { role: "user" as const, content: "User question", timestamp: new Date() },
      { role: "model" as const, content: "Model response", timestamp: new Date() },
    ]
    render(<AIChatPanel {...baseProps} messages={messages} />)
    expect(screen.getByText("User question")).toBeInTheDocument()
    expect(screen.getByText("Model response")).toBeInTheDocument()
  })

  it("shows offline banner when navigator is offline", () => {
    const originalOnLine = navigator.onLine
    Object.defineProperty(navigator, "onLine", { value: false, configurable: true })
    render(<AIChatPanel {...baseProps} />)
    expect(screen.getByText("No internet connection. AI requires a network connection to respond.")).toBeInTheDocument()
    Object.defineProperty(navigator, "onLine", { value: originalOnLine, configurable: true })
  })
})
