import { renderHook, act } from "@testing-library/react"
import { describe, expect, it, vi, beforeEach } from "vitest"
import { useChatSessions } from "./use-chat-sessions"
import { db } from "~/lib/db"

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

describe("useChatSessions", () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await db.chatHistory.clear()
    await db.chatSessions.clear()
  })

  it("initializes empty sessions when documentFingerprint is null", () => {
    const { result } = renderHook(() =>
      useChatSessions({
        documentFingerprint: null,
        messages: [],
      })
    )

    expect(result.current.sessions).toEqual([])
    expect(result.current.currentSessionId).toBeNull()
  })

  it("triggers callback on session switch", () => {
    const onSessionChange = vi.fn()
    const { result } = renderHook(() =>
      useChatSessions({
        documentFingerprint: "fingerprint",
        messages: [],
        onSessionChange,
      })
    )

    act(() => {
      result.current.switchSession("new-session-id")
    })

    expect(result.current.currentSessionId).toBe("new-session-id")
    expect(onSessionChange).toHaveBeenCalled()
  })
})
