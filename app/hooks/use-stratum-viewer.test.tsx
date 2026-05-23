import { act, renderHook, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { db } from "~/lib/db"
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
      useStratumViewer(
        ref,
        "/documents/example.pdf",
        DEFAULT_VIEWER_OPTIONS
      )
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

  it("overwrites viewer minZoom to 0.85 and enables zoom out on load", async () => {
    const engine = installStratumEngine("doc-fingerprint")
    const container = document.createElement("div")
    document.body.appendChild(container)

    const ref = { current: container }
    const { result, unmount } = renderHook(() =>
      useStratumViewer(
        ref,
        "/documents/example.pdf",
        DEFAULT_VIEWER_OPTIONS
      )
    )

    await waitFor(() => expect(result.current.isReady).toBe(true))

    const app = engine.instances[0]
    expect(app.viewer.minZoom).toBe(0.85)
    expect(result.current.zoomValue).toBe(1)
    expect(result.current.canZoomOut).toBe(true)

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

function installStratumEngine(fingerprint: string) {
  const instances: FakeStratumApp[] = []

  class Application {
    constructor(callbacks: ViewerCallbacks) {
      const app = new FakeStratumApp(fingerprint, callbacks)
      instances.push(app)

      queueMicrotask(() => {
        callbacks.onDocumentLoad?.(app)
        callbacks.onReady?.(app)
      })

      return app
    }
  }

  window.STRATUM = {
    defaults: {},
    Application,
    READ_DIRECTION: { LTR: "ltr", RTL: "rtl" },
    FLIPBOOK_PAGE_MODE: { AUTO: "auto", SINGLE: "single", DOUBLE: "double" },
    FLIPBOOK_SINGLE_PAGE_MODE: { BOOKLET: "booklet", ZOOM: "zoom" },
    CONTROLS_POSITION: { TOP: "top", BOTTOM: "bottom", HIDDEN: "hidden" },
    REQUEST_STATUS: { ON: "on", OFF: "off" },
    openFileOptions: {},
  } as unknown as Window["STRATUM"]

  window.jQuery = vi.fn((element: unknown) => ({
    element,
    remove: vi.fn(),
  }))

  return { instances }
}

type ViewerCallbacks = {
  onDocumentLoad?: (instance: FakeStratumApp) => void
  onReady?: (instance: FakeStratumApp) => void
  onPageChanged?: (instance: FakeStratumApp) => void
}

class FakeStratumApp {
  currentPageNumber = 1
  pageCount = 12
  zoomValue = 1
  isReady = true
  isRTL = false
  options: Record<string, unknown> = {}
  callbacks: ViewerCallbacks
  provider: {
    pdfDocument: {
      fingerprints: string[]
      getOutline: () => Promise<null>
      getDestination: () => Promise<null>
      getPageIndex: () => Promise<number>
      getPage: () => Promise<never>
    }
  }

  viewer = {
    minZoom: 1,
    maxZoom: 3,
    flexibility: 1,
    updateCSSLayer: vi.fn(),
    refresh: vi.fn(),
  }
  backGround = {
    css: vi.fn(),
  }
  resize = vi.fn()
  renderRequestStart = vi.fn()
  gotoPage = vi.fn((page: number) => {
    this.currentPageNumber = page
  })
  next = vi.fn()
  prev = vi.fn()
  start = vi.fn()
  end = vi.fn()
  zoom = vi.fn()
  getValidPage = vi.fn((page: number) =>
    Math.max(1, Math.min(this.pageCount, page))
  )
  container = {
    removeClass: vi.fn(() => ({ addClass: vi.fn() })),
    toggleClass: vi.fn(() => ({ toggleClass: vi.fn() })),
  }

  constructor(fingerprint: string, callbacks: ViewerCallbacks) {
    this.callbacks = callbacks
    this.provider = {
      pdfDocument: {
        fingerprints: [fingerprint],
        getOutline: vi.fn(async () => null),
        getDestination: vi.fn(async () => null),
        getPageIndex: vi.fn(async () => -1),
        getPage: vi.fn(async () => {
          throw new Error("Not used in this test")
        }),
      },
    }
  }
}
