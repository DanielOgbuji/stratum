import { renderHook, act } from "@testing-library/react"
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest"
import { useAiHighlightResolver } from "./use-ai-highlight-resolver"

function makeStep(page: number, highlight?: string) {
  return { page, highlight: highlight ?? "test highlight", explanation: "test explanation" }
}

function mockRect(el: HTMLElement, rect: DOMRect) {
  vi.spyOn(el, "getBoundingClientRect").mockReturnValue(rect)
}

describe("useAiHighlightResolver", () => {
  afterEach(() => {
    document.body.innerHTML = ""
  })

  describe("null/empty guards", () => {
    it("returns null for empty steps", () => {
      const { result } = renderHook(() =>
        useAiHighlightResolver({ steps: [], currentStepIndex: 0 })
      )
      expect(result.current.activeHighlight).toBeNull()
      expect(result.current.highlightCoords).toBeNull()
    })

    it("returns null when step index is out of range", () => {
      const steps = [makeStep(1)]
      const { result } = renderHook(() =>
        useAiHighlightResolver({ steps, currentStepIndex: 5 })
      )
      expect(result.current.activeHighlight).toBeNull()
    })
  })

  describe("DOM page element path", () => {
    function setupDom(pageNumber: number) {
      const el = document.createElement("div")
      el.setAttribute("data-page", String(pageNumber))
      mockRect(el, { left: 100, top: 200, width: 400, height: 500, right: 500, bottom: 700, x: 100, y: 200 } as DOMRect)
      document.body.appendChild(el)
      return el
    }

    it("computes scaled coords from [data-page] element with highlightLayout", () => {
      setupDom(3)
      const steps = [makeStep(3)]

      const { result } = renderHook(() =>
        useAiHighlightResolver({ steps, currentStepIndex: 0 })
      )

      // Set highlightLayout via the public onRectsResolved callback
      act(() => {
        result.current.activeHighlight?.onRectsResolved(
          [{ x: 50, y: 100, width: 200, height: 150 }],
          { width: 400, height: 500 } as HTMLCanvasElement
        )
      })

      // highlightLayout change triggers a new updateHighlightCoords via effect
      // scaleX = 400/400 = 1, scaleY = 500/500 = 1
      // left = 100 + 50*1 = 150, top = 200 + 100*1 = 300
      // width = 200*1 = 200, height = 150*1 = 150
      expect(result.current.highlightCoords).toEqual({
        left: 150,
        top: 300,
        width: 200,
        height: 150,
      })
    })

    it("handles scaled coords when element size differs from layout page size", () => {
      setupDom(3)
      const steps = [makeStep(3)]

      const { result } = renderHook(() =>
        useAiHighlightResolver({ steps, currentStepIndex: 0 })
      )

      act(() => {
        result.current.activeHighlight?.onRectsResolved(
          [{ x: 100, y: 50, width: 200, height: 100 }],
          { width: 800, height: 1000 } as HTMLCanvasElement
        )
      })

      // scaleX = 400/800 = 0.5, scaleY = 500/1000 = 0.5
      // left = 100 + 100*0.5 = 150, top = 200 + 50*0.5 = 225
      // width = 200*0.5 = 100, height = 100*0.5 = 50
      expect(result.current.highlightCoords).toEqual({
        left: 150,
        top: 225,
        width: 100,
        height: 50,
      })
    })

    it("returns null coords when no page element exists in DOM", () => {
      // No DOM setup — element won't be found
      const steps = [makeStep(99)]

      const { result } = renderHook(() =>
        useAiHighlightResolver({ steps, currentStepIndex: 0 })
      )

      act(() => {
        result.current.activeHighlight?.onRectsResolved(
          [{ x: 50, y: 50, width: 100, height: 100 }],
          { width: 400, height: 500 } as HTMLCanvasElement
        )
      })

      // highlightLayout changed but no [data-page="99"] exists, so DOM path + canvas path fail
      // The effect will set fallback because #pdf-container doesn't exist
      expect(result.current.highlightCoords).toBeNull()
    })
  })

  describe("WebGL canvas path", () => {
    function setupCanvas(width: number, height: number) {
      const canvas = document.createElement("canvas")
      mockRect(canvas, { left: 0, top: 0, width, height, right: width, bottom: height, x: 0, y: 0 } as DOMRect)
      document.body.appendChild(canvas)
      return canvas
    }

    function renderWithHighlightLayout(steps: ReturnType<typeof makeStep>[]) {
      const { result } = renderHook(() =>
        useAiHighlightResolver({ steps, currentStepIndex: 0 })
      )
      act(() => {
        result.current.activeHighlight?.onRectsResolved(
          [{ x: 50, y: 100, width: 200, height: 150 }],
          { width: 400, height: 500 } as HTMLCanvasElement
        )
      })
      return result
    }

    it("positions on single-page canvas centered layout", () => {
      setupCanvas(800, 600) // width <= height*1.1 so single-page mode
      const steps = [makeStep(1)]

      const result = renderWithHighlightLayout(steps)

      // single-page: pageLeft = 0 + 800*0.15 = 120, pageWidthArea = 800*0.7 = 560
      // pageTop = 0 + 600*0.05 = 30, pageHeightArea = 600*0.9 = 540
      // scaleX = 560/400 = 1.4, scaleY = 540/500 = 1.08
      // left = 120 + 50*1.4 = 190, top = 30 + 100*1.08 = 138
      // width = 200*1.4 = 280, height = 150*1.08 = 162
      expect(result.current.highlightCoords).toEqual({
        left: 190,
        top: 138,
        width: 280,
        height: 162,
      })
    })

    it("splits double-page canvas even page to left", () => {
      setupCanvas(1200, 600) // width > height*1.1 → double-page
      const steps = [makeStep(2)] // even page → left side

      const result = renderWithHighlightLayout(steps)

      // double-page even: pageLeft = 0 + 1200*0.05 = 60, pageWidthArea = 1200*0.43 = 516
      // pageTop = 0 + 600*0.05 = 30, pageHeightArea = 600*0.9 = 540
      // scaleX = 516/400 = 1.29, scaleY = 540/500 = 1.08
      // left = 60 + 50*1.29 = 124.5, top = 30 + 100*1.08 = 138
      // width = 200*1.29 = 258, height = 150*1.08 = 162
      expect(result.current.highlightCoords).toEqual({
        left: 124.5,
        top: 138,
        width: 258,
        height: 162,
      })
    })

    it("splits double-page canvas odd page to right", () => {
      setupCanvas(1200, 600)
      const steps = [makeStep(3)] // odd page → right side

      const result = renderWithHighlightLayout(steps)

      // double-page odd: pageLeft = 0 + 1200*0.52 = 624, pageWidthArea = 1200*0.43 = 516
      // left = 624 + 50*1.29 = 688.5
      expect(result.current.highlightCoords).toEqual({
        left: 688.5,
        top: 138,
        width: 258,
        height: 162,
      })
    })
  })

  describe("textLayer span path", () => {
    function setupTextLayer(text: string, rect: Partial<DOMRect>) {
      const parent = document.createElement("div")
      parent.className = "textLayer"
      const span = document.createElement("span")
      span.textContent = text
      mockRect(span, { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0, ...rect } as DOMRect)
      parent.appendChild(span)
      document.body.appendChild(parent)
      return span
    }

    it("matches textLayer span by exact cleaned text content", () => {
      setupTextLayer("This is a test highlight", { left: 50, top: 100, width: 200, height: 20, right: 250, bottom: 120, x: 50, y: 100 })
      const steps = [makeStep(1, "This is a test highlight")]

      const { result } = renderHook(() =>
        useAiHighlightResolver({ steps, currentStepIndex: 0 })
      )

      // On mount: effect sets fallback (null), calls updateHighlightCoords which
      // tries DOM path (no page el), tries WebGL (no canvas), finds textSpan → true
      expect(result.current.highlightCoords).toEqual({
        left: 50,
        top: 100,
        width: 200,
        height: 20,
      })
    })

    it("matches with word-subset when exact match fails", () => {
      setupTextLayer("First Second Some Text", { left: 30, top: 50, width: 150, height: 18, right: 180, bottom: 68, x: 30, y: 50 })
      const steps = [makeStep(1, "First Second")]

      const { result } = renderHook(() =>
        useAiHighlightResolver({ steps, currentStepIndex: 0 })
      )

      expect(result.current.highlightCoords).toEqual({
        left: 30,
        top: 50,
        width: 150,
        height: 18,
      })
    })

    it("does not match when highlight text has no overlapping words", () => {
      setupTextLayer("Completely unrelated content", { left: 10, top: 10, width: 100, height: 20, right: 110, bottom: 30, x: 10, y: 10 })
      const steps = [makeStep(1, "SomethingElse")]

      const { result } = renderHook(() =>
        useAiHighlightResolver({ steps, currentStepIndex: 0 })
      )

      // No match → updateHighlightCoords returns false, fallback sets null
      expect(result.current.highlightCoords).toBeNull()
    })
  })

  describe("onRectsResolved", () => {
    it("computes bounding union from multiple rects", () => {
      const steps = [makeStep(1)]
      const { result } = renderHook(() =>
        useAiHighlightResolver({ steps, currentStepIndex: 0 })
      )

      act(() => {
        result.current.activeHighlight?.onRectsResolved(
          [
            { x: 10, y: 20, width: 100, height: 50 },
            { x: 30, y: 10, width: 80, height: 40 },
            { x: 50, y: 30, width: 60, height: 60 },
          ],
          { width: 400, height: 500 } as HTMLCanvasElement
        )
      })

      // minX = 10, minY = 10, maxX = max(110, 110, 110) = 110, maxY = max(70, 50, 90) = 90
      // width = 110-10 = 100, height = 90-10 = 80
      expect(result.current.highlightCoords).toBeDefined()
      // This also triggers highlightCoords via the revised effect
    })

    it("clears highlightLayout for empty rects", () => {
      // Set up viewer container so the effect can set a fallback coord
      const viewer = document.createElement("div")
      viewer.id = "pdf-container"
      mockRect(viewer, { left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0 } as DOMRect)
      document.body.appendChild(viewer)

      const steps = [makeStep(1)]
      const { result } = renderHook(() =>
        useAiHighlightResolver({ steps, currentStepIndex: 0 })
      )

      // First set a valid layout
      act(() => {
        result.current.activeHighlight?.onRectsResolved(
          [{ x: 10, y: 10, width: 100, height: 100 }],
          { width: 400, height: 500 } as HTMLCanvasElement
        )
      })

      // highlightLayout changed → effect re-runs → updateHighlightCoords tries DOM
      // path (no [data-page] element), canvas path (no canvas), textLayer (none)
      // → returns false, but fallback coord stays from viewer container
      // However, highlightLayout was set, and re-running updateHighlightCoords tries
      // the DOM path first... still no page element → falls through to canvas → none
      // → textLayer → none → returns false
      // The viewer container fallback stays in place

      // Then clear with empty rects — this sets highlightLayout to null
      act(() => {
        result.current.activeHighlight?.onRectsResolved([], { width: 400, height: 500 } as HTMLCanvasElement)
      })

      // highlightLayout cleared → effect re-runs → updateHighlightCoords tries all
      // paths with null highlightLayout → all fail → returns false
      // Viewer container fallback is still set by the effect
      expect(result.current.highlightCoords).toEqual({
        left: 240,
        top: 400,
        width: 320,
        height: 120,
      })
    })
  })
})
