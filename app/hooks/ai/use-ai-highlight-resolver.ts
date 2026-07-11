import { useState, useEffect, useMemo, useCallback, useRef } from "react"
import type { Step } from "~/lib/db"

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
}

export function useAiHighlightResolver({
  steps,
  currentStepIndex,
}: UseAiHighlightResolverProps) {
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [highlightCoords, setHighlightCoords] = useState<HighlightRect | null>(null)
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [highlightLayout, setHighlightLayout] = useState<HighlightLayout | null>(null)
  const highlightCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const updateHighlightCoords = useCallback(() => {
    if (steps.length === 0 || !steps[currentStepIndex]) {
      setHighlightCoords(null)
      return false
    }

    const step = steps[currentStepIndex]
    const pageVal = step.page

    const pageEl = document.querySelector(
      `[data-page="${pageVal}"], [data-df-page="${pageVal}"], .page[data-page-number="${pageVal}"]`
    )

    const webglCanvas = document.querySelector(
      ".w-full.h-full canvas, #pdf-container canvas, .pdfViewer canvas, canvas"
    )

    // 1. Use stored canvas ref from onRectsResolved (exact coordinate mapping)
    const storedCanvas = highlightCanvasRef.current
    if (storedCanvas && storedCanvas.isConnected && highlightLayout) {
      const canvasRect = storedCanvas.getBoundingClientRect()
      if (canvasRect.width > 0 && canvasRect.height > 0) {
        const { x, y, width, height, pageWidth, pageHeight } = highlightLayout
        const scaleX = canvasRect.width / pageWidth
        const scaleY = canvasRect.height / pageHeight
        setHighlightCoords({
          left: canvasRect.left + x * scaleX,
          top: canvasRect.top + y * scaleY,
          width: width * scaleX,
          height: height * scaleY,
        })
        return true
      }
    }

    // 1b. Fallback: find canvas child inside page element
    if (pageEl && highlightLayout) {
      const pageCanvas = pageEl.querySelector<HTMLCanvasElement>('canvas')
      const anchorEl = pageCanvas ?? pageEl
      const anchorRect = anchorEl.getBoundingClientRect()
      if (anchorRect.width > 0 && anchorRect.height > 0) {
        const { x, y, width, height, pageWidth, pageHeight } = highlightLayout
        const scaleX = anchorRect.width / pageWidth
        const scaleY = anchorRect.height / pageHeight
        setHighlightCoords({
          left: anchorRect.left + x * scaleX,
          top: anchorRect.top + y * scaleY,
          width: width * scaleX,
          height: height * scaleY,
        })
        return true
      }
    }

    if (webglCanvas && highlightLayout) {
      const canvasRect = webglCanvas.getBoundingClientRect()
      if (canvasRect.width > 0 && canvasRect.height > 0) {
        const isDoublePage = canvasRect.width > canvasRect.height * 1.1 && steps.length > 0 && pageVal > 1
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
        const { x, y, width, height, pageWidth, pageHeight } = highlightLayout
        const scaleX = pageWidthArea / pageWidth
        const scaleY = pageHeightArea / pageHeight
        setHighlightCoords({
          left: pageLeft + x * scaleX,
          top: pageTop + y * scaleY,
          width: width * scaleX,
          height: height * scaleY,
        })
        return true
      }
    }

    // 2. Prioritize precise text span matching inside the current page (or entire document if pageEl is missing)
    const targetText = step.highlight?.trim()
    if (targetText) {
      const clean = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, "")
      const cleanTarget = clean(targetText)
      if (cleanTarget) {
        const searchContainer = pageEl ?? document
        const spans = Array.from(
          searchContainer.querySelectorAll(
            "span, .textLayer span, [class*='textLayer'] span, .df-search-hits, [class*='df-page'] span, .df-text-layer span"
          )
        )
        const words = targetText
          .toLowerCase()
          .split(/\s+/)
          .map((w) => w.replace(/[^a-z0-9]/g, ""))
          .filter((w) => w.length > 2)
        for (const span of spans) {
          const htmlSpan = span as HTMLElement
          const cleanSpanText = clean(htmlSpan.textContent || "")
          if (
            cleanSpanText &&
            (cleanSpanText.includes(cleanTarget) ||
              (words.length >= 2 &&
                cleanSpanText.includes(words[0]) &&
                cleanSpanText.includes(words[1])) ||
              (words.length === 1 && cleanSpanText.includes(words[0])))
          ) {
            const rect = htmlSpan.getBoundingClientRect()
            if (rect.width > 0 && rect.height > 0 && rect.left > 0 && rect.top > 0) {
              setHighlightCoords({
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
              })
              return true
            }
          }
        }
      }
    }

    return false
  }, [steps, currentStepIndex, highlightLayout])

  /* eslint-disable react-hooks/set-state-in-effect -- DOM measurement with retry polling; not derived state */
  useEffect(() => {
    const viewerContainer = document.querySelector("#pdf-container, .pdfViewer, .w-full.h-full")
    if (viewerContainer) {
      const containerRect = viewerContainer.getBoundingClientRect()
      setHighlightCoords({
        left: containerRect.left + containerRect.width / 2 - 160,
        top: containerRect.top + containerRect.height - 200,
        width: 320,
        height: 120,
      })
    } else {
      setHighlightCoords(null)
    }

    let active = true
    let attempts = 0
    const maxAttempts = 30
    const poll = () => {
      if (!active) return
      const found = updateHighlightCoords()
      if (found) return
      attempts++
      if (attempts < maxAttempts) {
        setTimeout(poll, 100)
      }
    }

    const found = updateHighlightCoords()
    if (!found) {
      setTimeout(poll, 100)
    }

    return () => { active = false }
  }, [currentStepIndex, steps, updateHighlightCoords])
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!highlightCoords) return
    const handler = () => { updateHighlightCoords() }
    window.addEventListener("resize", handler, { passive: true })
    const viewerContainer = document.querySelector(".pdfViewer")?.parentElement ?? window
    viewerContainer.addEventListener("scroll", handler, { passive: true })
    return () => {
      window.removeEventListener("resize", handler)
      viewerContainer.removeEventListener("scroll", handler)
    }
  }, [highlightCoords, updateHighlightCoords])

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
      rects.forEach((r) => {
        minX = Math.min(minX, r.x)
        minY = Math.min(minY, r.y)
        maxX = Math.max(maxX, r.x + r.width)
        maxY = Math.max(maxY, r.y + r.height)
      })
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
