import { act, renderHook, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { db } from "~/lib/db"
import { installStratumEngine } from "~/test/mocks/stratum-engine"
import { DEFAULT_VIEWER_OPTIONS, useStratumViewer } from "./use-stratum-viewer"

describe("useStratumViewer", () => {
  beforeEach(async () => {
    await resetDatabase()
  })

  afterEach(async () => {
    delete window.STRATUM
    delete window.jQuery
    await resetDatabase()
  })

  it("restores and persists page progress by PDF fingerprint", async () => {
    await db.file.put({ id: "doc-fingerprint", page: 5 })
    const engine = installStratumEngine("doc-fingerprint")
    const container = document.createElement("div")
    document.body.appendChild(container)

    const ref = { current: container }
    const { result, unmount } = renderHook(() =>
      useStratumViewer(ref, "/documents/example.pdf", DEFAULT_VIEWER_OPTIONS)
    )

    await waitFor(() => expect(result.current.isReady).toBe(true))
    await waitFor(() => expect(result.current.currentPage).toBe(5))

    const app = engine.instances[0]
    expect(app.gotoPage).toHaveBeenCalledWith(5)

    act(() => {
      app.currentPageNumber = 9
      app.callbacks.onPageChanged?.(app)
    })

    await waitFor(async () => {
      await expect(db.file.get("doc-fingerprint")).resolves.toMatchObject({
        page: 9,
      })
    })

    unmount()
    container.remove()
  })

  it("supports native search, clear search, and search navigation", async () => {
    const engine = installStratumEngine("doc-fingerprint")
    const container = document.createElement("div")
    document.body.appendChild(container)

    const ref = { current: container }
    const { result, unmount } = renderHook(() =>
      useStratumViewer(ref, "/documents/example.pdf", DEFAULT_VIEWER_OPTIONS)
    )

    await waitFor(() => expect(result.current.isReady).toBe(true))

    const app = engine.instances[0]
    const searchMock = vi.fn()
    const provider = app.provider as Record<string, unknown>
    provider.search = searchMock
    provider.searchHits = {
      3: [{ str: "foo" }],
      7: [{ str: "foo" }],
    }
    provider.pageCount = 12

    // 1. Test searchDocument
    act(() => {
      result.current.searchDocument("foo")
    })
    expect(searchMock).toHaveBeenCalledWith("foo")

    // 2. Test navigateSearch("next")
    app.currentPageNumber = 1
    act(() => {
      result.current.navigateSearch("next")
    })
    expect(app.gotoPage).toHaveBeenCalledWith(3)

    app.currentPageNumber = 3
    act(() => {
      result.current.navigateSearch("next")
    })
    expect(app.gotoPage).toHaveBeenCalledWith(7)

    app.currentPageNumber = 7
    act(() => {
      result.current.navigateSearch("next")
    })
    expect(app.gotoPage).toHaveBeenCalledWith(3) // Wraps around

    // 3. Test navigateSearch("prev")
    app.currentPageNumber = 5
    act(() => {
      result.current.navigateSearch("prev")
    })
    expect(app.gotoPage).toHaveBeenCalledWith(3)

    app.currentPageNumber = 3
    act(() => {
      result.current.navigateSearch("prev")
    })
    expect(app.gotoPage).toHaveBeenCalledWith(7) // Wraps around

    // 4. Test clearSearch
    act(() => {
      result.current.clearSearch()
    })
    expect(searchMock).toHaveBeenCalledWith("")
    expect(provider.searchHits).toEqual([])

    unmount()
    container.remove()
  })
})

async function resetDatabase() {
  if (!db.isOpen()) {
    await db.open()
  }

  await Promise.all([db.config.clear(), db.file.clear()])
}
