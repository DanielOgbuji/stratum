import { useState, useEffect, useMemo, useCallback, useRef, type RefObject } from "react"
import type { Step } from "~/lib/db"

const cleanText = (t: string) => t.toLowerCase().replaceAll(/[^a-z0-9]/g, "")

interface HighlightRect {
  left: number
  top: number
  width: number
  height: number
}

interface HighlightLayout {
  x: number
  y: number
  width: number
  height: number
  pageWidth: number
  pageHeight: number
}

interface UseAiHighlightResolverProps {
  steps: Step[]
  currentStepIndex: number
  currentPage: number
}

function computeCoordsFromStoredCanvas(
  storedCanvas: HTMLCanvasElement,
  layout: HighlightLayout
): HighlightRect | null {
  const canvasRect = storedCanvas.getBoundingClientRect()
  if (canvasRect.width <= 0 || canvasRect.height <= 0) return null
  const { x, y, width, height, pageWidth, pageHeight } = layout
  const scaleX = canvasRect.width / pageWidth
  const scaleY = canvasRect.height / pageHeight
  return {
    left: canvasRect.left + x * scaleX,
    top: canvasRect.top + y * scaleY,
    width: width * scaleX,
    height: height * scaleY,
  }
}

function computeCoordsFromPageElement(
  pageEl: Element,
  layout: HighlightLayout
): HighlightRect | null {
  const pageCanvas = pageEl.querySelector<HTMLCanvasElement>("canvas")
  const anchorEl = pageCanvas ?? pageEl
  const anchorRect = anchorEl.getBoundingClientRect()
  if (anchorRect.width <= 0 || anchorRect.height <= 0) return null
  const { x, y, width, height, pageWidth, pageHeight } = layout
  const scaleX = anchorRect.width / pageWidth
  const scaleY = anchorRect.height / pageHeight
  return {
    left: anchorRect.left + x * scaleX,
    top: anchorRect.top + y * scaleY,
    width: width * scaleX,
    height: height * scaleY,
  }
}

function computeCoordsFromWebGLCanvas(
  webglCanvas: Element,
  layout: HighlightLayout,
  pageVal: number,
  stepsLength: number
): HighlightRect | null {
  const canvasRect = webglCanvas.getBoundingClientRect()
  if (canvasRect.width <= 0 || canvasRect.height <= 0) return null
  const isDoublePage = canvasRect.width > canvasRect.height * 1.1 && stepsLength > 0 && pageVal > 1
  let pageLeft: number
  let pageWidthArea: number
  if (isDoublePage) {
    pageLeft = pageVal % 2 === 0
      ? canvasRect.left + canvasRect.width * 0.05
      : canvasRect.left + canvasRect.width * 0.52
    pageWidthArea = canvasRect.width * 0.43
  } else {
    pageLeft = canvasRect.left + canvasRect.width * 0.15
    pageWidthArea = canvasRect.width * 0.7
  }
  const pageTop = canvasRect.top + canvasRect.height * 0.05
  const pageHeightArea = canvasRect.height * 0.9
  const { x, y, width, height, pageWidth, pageHeight } = layout
  const scaleX = pageWidthArea / pageWidth
  const scaleY = pageHeightArea / pageHeight
  return {
    left: pageLeft + x * scaleX,
    top: pageTop + y * scaleY,
    width: width * scaleX,
    height: height * scaleY,
  }
}

function matchesSpanText(cleanSpanText: string, cleanTarget: string, words: string[]): boolean {
  if (!cleanSpanText) return false
  if (cleanSpanText.includes(cleanTarget)) return true
  if (words.length >= 2 && cleanSpanText.includes(words[0]) && cleanSpanText.includes(words[1])) return true
  if (words.length === 1 && cleanSpanText.includes(words[0])) return true
  return false
}

function findTextSpanMatch(
  targetText: string,
  pageEl: Element | null
): HighlightRect | null {
  const cleanTarget = cleanText(targetText)
  if (!cleanTarget) return null
  const searchContainer = pageEl ?? document
  const spans = Array.from(
    searchContainer.querySelectorAll(
      "span, .textLayer span, [class*='textLayer'] span, .df-search-hits, [class*='df-page'] span, .df-text-layer span"
    )
  )
  const words = targetText
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replaceAll(/[^a-z0-9]/g, ""))
    .filter((w) => w.length > 2)
  for (const span of spans) {
    const htmlSpan = span as HTMLElement
    const cleanSpanText = cleanText(htmlSpan.textContent || "")
    if (matchesSpanText(cleanSpanText, cleanTarget, words)) {
      const rect = htmlSpan.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0 && rect.left > 0 && rect.top > 0) {
        return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
      }
    }
  }
  return null
}

let lastSetCoords: HighlightRect | null = null
let isCoordsNulled = false

const OFFSCREEN_HIDE = 120
const OFFSCREEN_SHOW = 40

function trySetCoords(coords: HighlightRect | null, setHighlightCoords: (c: HighlightRect | null) => void): boolean {
  if (!coords) return false
  if (isCoordsNulled) {
    const backOnScreen =
      coords.top + coords.height > OFFSCREEN_SHOW &&
      coords.top < globalThis.innerHeight - OFFSCREEN_SHOW &&
      coords.left + coords.width > OFFSCREEN_SHOW &&
      coords.left < globalThis.innerWidth - OFFSCREEN_SHOW
    if (!backOnScreen) return false
    isCoordsNulled = false
  } else {
    const goneOffScreen =
      coords.top + coords.height < -OFFSCREEN_HIDE ||
      coords.top > globalThis.innerHeight + OFFSCREEN_HIDE ||
      coords.left + coords.width < -OFFSCREEN_HIDE ||
      coords.left > globalThis.innerWidth + OFFSCREEN_HIDE
    if (goneOffScreen) {
      isCoordsNulled = true
      lastSetCoords = null
      setHighlightCoords(null)
      return false
    }
  }
  if (
    lastSetCoords &&
    Math.round(lastSetCoords.left) === Math.round(coords.left) &&
    Math.round(lastSetCoords.top) === Math.round(coords.top) &&
    Math.round(lastSetCoords.width) === Math.round(coords.width) &&
    Math.round(lastSetCoords.height) === Math.round(coords.height)
  ) {
    return true
  }
  lastSetCoords = coords
  setHighlightCoords(coords)
  return true
}

function tryLayoutPaths(
  highlightLayout: HighlightLayout,
  opts: {
    storedCanvas: HTMLCanvasElement | null
    pageEl: Element | null
    webglCanvas: Element | null
    pageVal: number
    totalPages: number
    setHighlightCoords: (coords: HighlightRect | null) => void
  }
): boolean {
  const { storedCanvas, pageEl, webglCanvas, pageVal, totalPages, setHighlightCoords } = opts
  if (storedCanvas?.isConnected && trySetCoords(computeCoordsFromStoredCanvas(storedCanvas, highlightLayout), setHighlightCoords)) return true
  if (pageEl) {
    const pageCoords = computeCoordsFromPageElement(pageEl, highlightLayout)
    if (pageCoords) {
      if (trySetCoords(pageCoords, setHighlightCoords)) return true
    } else if (webglCanvas && trySetCoords(computeCoordsFromWebGLCanvas(webglCanvas, highlightLayout, pageVal, totalPages), setHighlightCoords)) {
      return true
    }
  } else if (webglCanvas && trySetCoords(computeCoordsFromWebGLCanvas(webglCanvas, highlightLayout, pageVal, totalPages), setHighlightCoords)) {
    return true
  }
  return false
}

function resolveHighlightCoords(
  steps: Step[],
  currentStepIndex: number,
  currentPage: number,
  opts: {
    highlightLayout: HighlightLayout | null
    highlightCanvasRef: RefObject<HTMLCanvasElement | null>
    setHighlightCoords: (coords: HighlightRect | null) => void
  }
): boolean {
  const { highlightLayout, highlightCanvasRef, setHighlightCoords } = opts
  if (steps.length === 0 || !steps[currentStepIndex]) {
    setHighlightCoords(null)
    return false
  }

  const step = steps[currentStepIndex]

  if (step.page != null && currentPage != null && step.page !== currentPage) {
    return false
  }
  const pageVal = step.page

  const viewerRoot = document.querySelector("#pdf-container, .pdfViewer, .df-viewer-container, .w-full.h-full")
  const pageEl = viewerRoot
    ? viewerRoot.querySelector(`[data-page="${pageVal}"], [data-df-page="${pageVal}"], .page[data-page-number="${pageVal}"]`)
    : document.querySelector(`[data-page="${pageVal}"], [data-df-page="${pageVal}"], .page[data-page-number="${pageVal}"]`)

  const webglCanvas = document.querySelector(
    ".w-full.h-full canvas, #pdf-container canvas, .pdfViewer canvas, canvas"
  )

  const storedCanvas = highlightCanvasRef.current
  if (highlightLayout && tryLayoutPaths(highlightLayout, { storedCanvas, pageEl, webglCanvas, pageVal, totalPages: steps.length, setHighlightCoords })) {
    return true
  }

  const targetText = step.highlight?.trim()
  if (targetText && trySetCoords(findTextSpanMatch(targetText, pageEl), setHighlightCoords)) return true

  return false
}

export function useAiHighlightResolver({
  steps,
  currentStepIndex,
  currentPage,
}: UseAiHighlightResolverProps) {

  const [highlightCoords, setHighlightCoords] = useState<HighlightRect | null>(null)

  const [highlightLayout, setHighlightLayout] = useState<HighlightLayout | null>(null)
  const highlightCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const updateHighlightCoords = useCallback(() => {
    return resolveHighlightCoords(steps, currentStepIndex, currentPage, { highlightLayout, highlightCanvasRef, setHighlightCoords })
  }, [steps, currentStepIndex, currentPage, highlightLayout])

   
  useEffect(() => {
    isCoordsNulled = false
    lastSetCoords = null
    setHighlightCoords(null)

    let active = true
    let attempts = 0
    let pollTimer: ReturnType<typeof setTimeout> | undefined
    const maxAttempts = 30
    const poll = () => {
      if (!active) return
      const found = updateHighlightCoords()
      if (found) return
      attempts++
      if (attempts < maxAttempts) {
        pollTimer = setTimeout(poll, 100)
      }
    }

    const found = updateHighlightCoords()
    if (!found) {
      pollTimer = setTimeout(poll, 100)
    }

    return () => { active = false; if (pollTimer) clearTimeout(pollTimer) }
  }, [currentStepIndex, steps, updateHighlightCoords])
   

  useEffect(() => {
    if (steps.length === 0) return
    const handler = () => { updateHighlightCoords() }
    globalThis.addEventListener("resize", handler, { passive: true })
    let rafId: number
    const loop = () => {
      updateHighlightCoords()
      rafId = requestAnimationFrame(loop)
    }
    rafId = requestAnimationFrame(loop)
    return () => {
      globalThis.removeEventListener("resize", handler)
      cancelAnimationFrame(rafId)
    }
  }, [steps, currentStepIndex, updateHighlightCoords])

  const handleRectsResolved = useCallback(
    (
      rects: { x: number; y: number; width: number; height: number }[],
      canvas: HTMLCanvasElement
    ) => {
      highlightCanvasRef.current = canvas
      if (!rects || rects.length === 0) {
        setHighlightLayout(null)
        return
      }
      let minX = Infinity
      let minY = Infinity
      let maxX = -Infinity
      let maxY = -Infinity
      for (const r of rects) {
        minX = Math.min(minX, r.x)
        minY = Math.min(minY, r.y)
        maxX = Math.max(maxX, r.x + r.width)
        maxY = Math.max(maxY, r.y + r.height)
      }
      setHighlightLayout({
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY,
        pageWidth: canvas.width,
        pageHeight: canvas.height,
      })
    },
    []
  )

  const activeHighlight = useMemo(() => {
    if (steps.length > 0 && steps[currentStepIndex]?.highlight) {
      return {
        text: steps[currentStepIndex].highlight,
        page: steps[currentStepIndex].page,
        onRectsResolved: handleRectsResolved,
      }
    }
    return null
  }, [steps, currentStepIndex, handleRectsResolved])

  return { activeHighlight, highlightCoords }
}
