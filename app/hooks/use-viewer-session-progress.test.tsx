import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { db } from "~/lib/db"
import {
  useViewerSessionProgress,
  PROGRESS_SAVE_DEBOUNCE_MS,
} from "./use-viewer-session-progress"

describe("useViewerSessionProgress", () => {
  beforeEach(async () => {
    await resetDatabase()
  })

  afterEach(async () => {
    await resetDatabase()
  })

  it("loads null progress if fingerprint is missing", async () => {
    const { result } = renderHook(() => useViewerSessionProgress())
    const progress = await result.current.loadProgress(null)
    expect(progress).toBeNull()
  })

  it("saves progress with debounce to prevent database thrashing", async () => {
    const { result } = renderHook(() => useViewerSessionProgress())

    act(() => {
      result.current.saveProgress("pdf-fingerprint-123", 5)
      result.current.saveProgress("pdf-fingerprint-123", 6)
      result.current.saveProgress("pdf-fingerprint-123", 7)
    })

    // Before debounce timer expires, it shouldn't be in the database
    let record = await db.file.get("pdf-fingerprint-123")
    expect(record).toBeUndefined()

    // Wait for the 500ms debounce to expire using real setTimeout
    await new Promise((resolve) =>
      setTimeout(resolve, PROGRESS_SAVE_DEBOUNCE_MS + 50)
    )

    record = await db.file.get("pdf-fingerprint-123")
    expect(record).toBeDefined()
    expect(record?.page).toBe(7)
  })

  it("loads saved progress correctly", async () => {
    await db.file.put({
      id: "fingerprint-abc",
      page: 12,
      updatedAt: Date.now(),
    })

    const { result } = renderHook(() => useViewerSessionProgress())
    const progress = await result.current.loadProgress("fingerprint-abc")
    expect(progress).toBe(12)
  })
})

async function resetDatabase() {
  if (!db.isOpen()) {
    await db.open()
  }
  await Promise.all([db.config.clear(), db.file.clear()])
}
