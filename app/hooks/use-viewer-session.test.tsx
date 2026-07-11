import { act, renderHook, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { db } from "~/lib/db"
import { DEFAULT_VIEWER_OPTIONS } from "~/types/engine"
import { useViewerSession } from "./use-viewer-session"

describe("useViewerSession", () => {
  beforeEach(async () => {
    await resetDatabase()
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })
  })

  afterEach(async () => {
    await resetDatabase()
    // @ts-expect-error — deleting optional browser API for test isolation
    delete window.matchMedia
  })

  it("restores persisted viewer settings and panel state", async () => {
    await db.config.bulkPut([
      { key: "backgroundColor", value: "#fefefe" },
      { key: "maxDPI", value: 4 },
      { key: "settings_active", value: true },
    ])

    const { result } = renderHook(() => useViewerSession())

    await waitFor(() => {
      expect(result.current.options).toMatchObject({
        ...DEFAULT_VIEWER_OPTIONS,
        backgroundColor: "#fefefe",
        maxDPI: 4,
      })
    })

    expect(result.current.isSettingsOpen).toBe(true)
  })

  it("persists viewer settings and the document selection lifecycle", async () => {
    const selectedFile = new File(["selected"], "selected.pdf", {
      type: "application/pdf",
    })
    const { result } = renderHook(() => useViewerSession())

    act(() => {
      result.current.updateOptions({
        backgroundColor: "#ffffff",
        pageRotation: 90,
      })
      result.current.setSettingsOpen(true)
      result.current.openDocument(selectedFile)
    })

    expect(result.current.options.backgroundColor).toBe("#ffffff")
    expect(result.current.options.pageRotation).toBe(90)
    expect(result.current.isSettingsOpen).toBe(true)
    expect(result.current.pdfSource).toBe(selectedFile)

    await waitFor(async () => {
      await expectConfigValue("backgroundColor", "#ffffff")
      await expectConfigValue("pageRotation", 90)
      await expectConfigValue("settings_active", true)

      expect(await db.config.get("last_file")).toBeDefined()
    })

    act(() => {
      result.current.closeDocument()
    })

    expect(result.current.pdfSource).toBeNull()
    await waitFor(async () => {
      expect(await db.config.get("last_file")).toBeUndefined()
    })
  })

  it("stores StoredFileMeta instead of raw File object", async () => {
    await resetDatabase()
    const { result } = renderHook(() => useViewerSession())

    act(() => {
      result.current.openDocument(new File(["data"], "test.pdf", { type: "application/pdf" }))
    })

    await waitFor(async () => {
      const record = await db.config.get("last_file")
      expect(record).toBeDefined()
    })

    const record = await db.config.get("last_file")
    if (record == null) throw new Error("expected record")
    const stored = record.value as Record<string, unknown>
    expect(stored).not.toBeInstanceOf(File)
    expect(stored).toMatchObject({ name: "test.pdf", lastModified: expect.any(Number) })
    expect(typeof stored.size).toBe("number")
  })
})

async function resetDatabase() {
  if (!db.isOpen()) {
    await db.open()
  }

  await Promise.all([db.config.clear(), db.file.clear()])
}

async function expectConfigValue(key: string, expectedValue: unknown) {
  await expect(db.config.get(key)).resolves.toMatchObject({
    value: expectedValue,
  })
}
