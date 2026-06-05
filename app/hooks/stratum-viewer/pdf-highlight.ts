import type { RefObject } from "react"
import type {
  PDFDocumentProxy,
  PDFPageRenderParameters,
  StratumAppInstance,
} from "~/hooks/stratum-viewer/types"

export type HighlightRequest = { text: string; page: number } | null

interface PdfTextItem {
  str?: string
  width?: number
  height?: number
  transform: number[]
}

interface PdfViewportWithConversion {
  convertToViewportPoint: (x: number, y: number) => [number, number]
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

        if (!highlight?.text.trim() || pageNumber !== highlight.page) {
          return renderTask
        }

        const nextPromise = renderTask.promise.then(async () => {
          try {
            const textContent = await page.getTextContent()
            const matchedItems = findMatchingTextItems(
              textContent.items as PdfTextItem[],
              highlight.text
            )

            if (matchedItems.length === 0) {
              return
            }

            const viewport =
              renderParams.viewport as unknown as PdfViewportWithConversion
            const context = renderParams.canvasContext

            context.save()
            matchedItems.forEach((item) => {
              const rect = getViewportRect(item, viewport)
              context.fillStyle = "rgba(234, 179, 8, 0.3)"
              context.fillRect(
                rect.x - 2,
                rect.y - 2,
                rect.width + 4,
                rect.height + 4
              )
              context.strokeStyle = "rgba(234, 179, 8, 0.8)"
              context.lineWidth = 1.5
              context.strokeRect(
                rect.x - 2,
                rect.y - 2,
                rect.width + 4,
                rect.height + 4
              )
            })
            context.restore()
          } catch (error) {
            console.error("Error drawing highlights:", error)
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
    ;[pageNumber, pageNumber - 1, pageNumber + 1].forEach((candidate) => {
      const page = appInstance.viewer.getPageByNumber(candidate) as unknown as {
        textureStamp?: unknown
        textureLoaded?: boolean
      }

      if (page) {
        page.textureStamp = null
        page.textureLoaded = false
      }
    })
  }

  appInstance.resize()
  appInstance.viewer.refresh()
}

function getViewportRect(
  item: PdfTextItem,
  viewport: PdfViewportWithConversion
) {
  const transform = item.transform
  const x = transform[4]
  const y = transform[5]
  const height =
    item.height || Math.abs(transform[3]) || Math.abs(transform[0]) || 12
  const width =
    typeof item.width === "number" && item.width > 0
      ? item.width
      : item.str
        ? item.str.length * height * 0.5
        : 10

  const [left, bottom] = viewport.convertToViewportPoint(x, y)
  const [right, top] = viewport.convertToViewportPoint(x + width, y + height)

  return {
    x: Math.min(left, right),
    y: Math.min(top, bottom),
    width: Math.abs(right - left),
    height: Math.abs(bottom - top),
  }
}

function findMatchingTextItems(items: PdfTextItem[], query: string) {
  const cleanQuery = query.trim().toLowerCase()
  const normalizedQuery = cleanQuery.replace(/[^a-z0-9]/g, "")

  if (normalizedQuery.length < 4) {
    return []
  }

  let fullText = ""
  const itemRanges: Array<{ start: number; end: number; item: PdfTextItem }> =
    []

  items.forEach((item) => {
    const text = item.str || ""
    const start = fullText.length
    fullText += text
    itemRanges.push({ start, end: fullText.length, item })
  })

  const normalizedFullText = fullText.toLowerCase().replace(/[^a-z0-9]/g, "")
  const matchedItems: PdfTextItem[] = []
  let normalizedIndex = normalizedFullText.indexOf(normalizedQuery)

  while (normalizedIndex !== -1) {
    const originalRange = mapNormalizedRangeToOriginalRange(
      fullText,
      normalizedIndex,
      normalizedIndex + normalizedQuery.length
    )

    itemRanges.forEach((range) => {
      if (
        range.end > originalRange.start &&
        range.start < originalRange.end &&
        !matchedItems.includes(range.item)
      ) {
        matchedItems.push(range.item)
      }
    })

    normalizedIndex = normalizedFullText.indexOf(
      normalizedQuery,
      normalizedIndex + 1
    )
  }

  return matchedItems
}

function mapNormalizedRangeToOriginalRange(
  fullText: string,
  normalizedStart: number,
  normalizedEnd: number
) {
  let originalIndex = 0
  let normalizedIndex = 0

  while (originalIndex < fullText.length && normalizedIndex < normalizedStart) {
    if (isSearchableCharacter(fullText[originalIndex])) {
      normalizedIndex++
    }
    originalIndex++
  }

  while (
    originalIndex < fullText.length &&
    !isSearchableCharacter(fullText[originalIndex])
  ) {
    originalIndex++
  }

  const start = originalIndex

  while (originalIndex < fullText.length && normalizedIndex < normalizedEnd) {
    if (isSearchableCharacter(fullText[originalIndex])) {
      normalizedIndex++
    }
    originalIndex++
  }

  return { start, end: originalIndex }
}

function isSearchableCharacter(character: string) {
  return /[a-z0-9]/.test(character.toLowerCase())
}
