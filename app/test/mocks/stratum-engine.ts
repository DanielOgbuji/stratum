import { vi } from "vitest"
import type { StratumAppInstance, StratumEngine } from "~/types/engine"

type ViewerCallbacks = {
  onDocumentLoad?: (instance: FakeStratumApp) => void
  onReady?: (instance: FakeStratumApp) => void
  onPageChanged?: (instance: FakeStratumApp) => void
}

export class FakeStratumApp {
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
  getCurrentLabel = vi.fn(() => String(this.currentPageNumber))

  constructor(fingerprint: string, callbacks: ViewerCallbacks) {
    this.callbacks = callbacks
    this.provider = {
      pdfDocument: {
        fingerprints: [fingerprint],
        getOutline: vi.fn(async () => null),
        getDestination: vi.fn(async () => null),
        getPageIndex: vi.fn(async () => -1),
        getPage: vi.fn(async () => {
          throw new Error("Not used in mock")
        }),
      },
    }
  }
}

export interface InstalledEngine {
  instances: FakeStratumApp[]
}

export function installStratumEngine(fingerprint: string): InstalledEngine {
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
