import type { RefObject } from "react"
import type {
  PDFDocumentProxy,
  PDFPageRenderParameters,
  StratumAppInstance,
} from "~/hooks/viewer/engine/types"
import {
  getViewportRect,
  findMatchingTextGroups,
  type PdfTextItem,
  type PdfViewportWithConversion,
} from "~/hooks/viewer/engine/pdf-text-matching"

export interface HighlightRect {
  x: number
  y: number
  width: number
  height: number
}

export type HighlightRequest = {
  text: string
  page: number
  onRectsResolved?: (
    rects: HighlightRect[],
    canvas: HTMLCanvasElement
  ) => void
} | null

function renderPdfHighlightGroups(
  matchedGroups: PdfTextItem[][],
  context: CanvasRenderingContext2D,
  viewport: PdfViewportWithConversion,
  primaryRects: HighlightRect[],
): void {
  if (matchedGroups.length === 0) return
  context.save()
  for (const [groupIdx, group] of matchedGroups.entries()) {
    const isPrimary = groupIdx === 0
    const fillStyle = isPrimary ? "rgba(234, 179, 8, 0.3)" : "rgba(156, 163, 175, 0.15)"
    const strokeStyle = isPrimary ? "rgba(234, 179, 8, 0.8)" : "rgba(156, 163, 175, 0.4)"

    console.debug(`[pdf-highlight] Rendering group ${groupIdx} | isPrimary: ${isPrimary} | items: ${group.length}`)
    for (const item of group) {
      const rect = getViewportRect(item, viewport)
      if (isPrimary) primaryRects.push(rect)
      context.fillStyle = fillStyle
      context.fillRect(rect.x - 2, rect.y - 2, rect.width + 4, rect.height + 4)
      context.strokeStyle = strokeStyle
      context.lineWidth = 1.5
      context.strokeRect(rect.x - 2, rect.y - 2, rect.width + 4, rect.height + 4)
    }
  }
  context.restore()
}

export function wrapPdfDocumentWithHighlight(
  originalDoc: PDFDocumentProxy,
  highlightRef: RefObject<HighlightRequest>
): PDFDocumentProxy {
  const wrappedDoc = Object.create(originalDoc)

  wrappedDoc.getPage = async (pageNumber: number) => {
    const page = await originalDoc.getPage(pageNumber)

    if (
      page &&
      typeof page.render === "function" &&
      !(page as any).__isWrapped
    ) {
      ;(page as any).__isWrapped = true
      const originalRender = page.render

      page.render = function (
        this: unknown,
        renderParams: PDFPageRenderParameters
      ) {
        const renderTask = originalRender.call(this, renderParams)
        const highlight = highlightRef.current

        if (!highlight) {
          return renderTask
        }

        const hasText = !!highlight.text.trim()
        if (!hasText || pageNumber !== highlight.page) {
          return renderTask
        }

        const nextPromise = renderTask.promise.then(async () => {
          try {
            const viewport =
              renderParams.viewport as unknown as PdfViewportWithConversion
            const context = renderParams.canvasContext
            const primaryRects: HighlightRect[] = []

            if (hasText) {
              console.debug(`[pdf-highlight] Drawing highlights triggered for page ${pageNumber} | query: "${highlight.text}"`)
              const textContent = await page.getTextContent()
              const matchedGroups = findMatchingTextGroups(
                textContent.items as PdfTextItem[],
                highlight.text
              )

              console.debug(`[pdf-highlight] findMatchingTextGroups returned ${matchedGroups.length} match groups.`)
              if (matchedGroups.length === 0) {
                console.debug(`[pdf-highlight] Highlight failed: no matching text items found on page ${pageNumber} for query: "${highlight.text}"`)
              }
              renderPdfHighlightGroups(matchedGroups, context, viewport, primaryRects)
            }

            if (highlight.onRectsResolved && primaryRects.length > 0) {
              console.debug(`[pdf-highlight] onRectsResolved: sending ${primaryRects.length} primary rects to anchor stepper.`)
              highlight.onRectsResolved(primaryRects, context.canvas)
            }
          } catch (error) {
            console.error("[pdf-highlight] Error drawing highlights:", error)
          }
        })

        try {
          Object.defineProperty(renderTask, "promise", {
            value: nextPromise,
            writable: true,
            configurable: true,
          })
        } catch (error) {
          console.error("Failed to update PDF render task promise:", error)
        }

        return renderTask
      }
    }

    return page
  }

  return wrappedDoc
}

export function redrawPdfHighlight(appInstance: StratumAppInstance | null) {
  if (!appInstance?.viewer) {
    return
  }

  const provider = appInstance.provider as unknown as {
    textureCache?: Record<string, unknown>
  }

  if (provider.textureCache) {
    provider.textureCache = {}
  }

  const pageNumber = appInstance.currentPageNumber
  if (pageNumber) {
    for (const candidate of [pageNumber, pageNumber - 1, pageNumber + 1]) {
      const page = appInstance.viewer.getPageByNumber(candidate) as unknown as {
        textureStamp?: unknown
        textureLoaded?: boolean
      }

      if (page) {
        page.textureStamp = null
        page.textureLoaded = false
      }
    }
  }

  appInstance.resize()
  appInstance.viewer.refresh()
}


