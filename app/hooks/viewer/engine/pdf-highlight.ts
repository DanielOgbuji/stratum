import type { RefObject } from "react"
import type {
  PDFDocumentProxy,
  PDFPageRenderParameters,
  StratumAppInstance,
} from "~/hooks/viewer/engine/types"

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

            const rects: HighlightRect[] = []
            context.save()
            matchedItems.forEach((item) => {
              const rect = getViewportRect(item, viewport)
              rects.push(rect)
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

            if (highlight.onRectsResolved) {
              highlight.onRectsResolved(rects, context.canvas)
            }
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

const GREEK_MAP: Record<string, string> = {
  "θ": "theta",
  "α": "alpha",
  "β": "beta",
  "γ": "gamma",
  "δ": "delta",
  "Δ": "delta",
  "ε": "epsilon",
  "λ": "lambda",
  "μ": "mu",
  "π": "pi",
  "ρ": "rho",
  "σ": "sigma",
  "τ": "tau",
  "φ": "phi",
  "ω": "omega",
  "Ω": "omega",
}

const LATEX_MAP: Record<string, string> = {
  "\\theta": "theta",
  "\\alpha": "alpha",
  "\\beta": "beta",
  "\\gamma": "gamma",
  "\\delta": "delta",
  "\\Delta": "delta",
  "\\epsilon": "epsilon",
  "\\lambda": "lambda",
  "\\mu": "mu",
  "\\pi": "pi",
  "\\rho": "rho",
  "\\sigma": "sigma",
  "\\tau": "tau",
  "\\phi": "phi",
  "\\omega": "omega",
  "\\Omega": "omega",
  "\\sin": "sin",
  "\\cos": "cos",
  "\\tan": "tan",
}

function buildNormalizedText(text: string) {
  let normalized = ""
  const indexMap: number[] = []

  let i = 0
  while (i < text.length) {
    let matchedCommand = ""
    let replacement = ""

    // Check for LaTeX commands in text
    if (text[i] === "\\") {
      for (const [cmd, repl] of Object.entries(LATEX_MAP)) {
        if (text.startsWith(cmd, i)) {
          matchedCommand = cmd
          replacement = repl
          break
        }
      }
      if (!matchedCommand) {
        const cmdMatch = text.slice(i).match(/^\\([a-zA-Z]+)/)
        if (cmdMatch) {
          matchedCommand = cmdMatch[0]
          replacement = ""
        }
      }
    }

    // Check for Greek characters
    if (!matchedCommand) {
      const char = text[i]
      if (GREEK_MAP[char]) {
        matchedCommand = char
        replacement = GREEK_MAP[char]
      }
    }

    if (matchedCommand) {
      const origIndex = i
      const cleanRepl = replacement.toLowerCase().replace(/[^a-z0-9]/g, "")
      for (let j = 0; j < cleanRepl.length; j++) {
        normalized += cleanRepl[j]
        indexMap.push(origIndex)
      }
      i += matchedCommand.length
    } else {
      const char = text[i]
      const lowerChar = char.toLowerCase()
      if (/[a-z0-9]/.test(lowerChar)) {
        normalized += lowerChar
        indexMap.push(i)
      }
      i++
    }
  }

  return { normalized, indexMap }
}

export function findMatchingTextItems(items: PdfTextItem[], query: string) {
  const subQueries = query.split(";").map(q => q.trim()).filter(Boolean)
  const allMatched: PdfTextItem[] = []

  for (const subQuery of subQueries) {
    const matched = findMatchingTextSubItem(items, subQuery)
    matched.forEach(item => {
      if (!allMatched.includes(item)) {
        allMatched.push(item)
      }
    })
  }

  return allMatched
}

function findMatchingTextSubItem(items: PdfTextItem[], query: string) {
  const cleanQuery = query.trim()
  const { normalized: normalizedQuery } = buildNormalizedText(cleanQuery)

  const STOP_WORDS = new Set([
    "the", "and", "for", "are", "but", "not", "you", "all", "any", "can",
    "her", "his", "our", "out", "she", "who", "its", "use", "has", "had",
    "was", "him", "one", "two", "six", "ten", "any", "that", "this",
    "with", "from", "they", "been", "have", "were", "what", "into", "some",
    "your", "them", "then", "than", "their", "there", "about", "which",
    "would", "these", "other", "after", "under", "again", "above", "below",
    "on", "in", "at", "to", "by", "of", "or", "an", "as", "if", "is",
    "it", "so", "up", "do", "go", "me", "my", "no", "us", "we", "am",
    "be", "he", "oh", "ok"
  ])

  if (normalizedQuery.length < 2 || (normalizedQuery.length < 4 && STOP_WORDS.has(normalizedQuery))) {
    return []
  }

  let fullText = ""
  const itemRanges: Array<{ start: number; end: number; item: PdfTextItem }> = []

  items.forEach((item) => {
    const text = item.str || ""
    const start = fullText.length
    fullText += text
    itemRanges.push({ start, end: fullText.length, item })
  })

  const { normalized: normalizedFullText, indexMap } = buildNormalizedText(fullText)
  const matchedItems: PdfTextItem[] = []

  const addMatchRange = (startIdx: number, endIdx: number) => {
    if (startIdx >= indexMap.length || endIdx - 1 >= indexMap.length) return
    const origStart = indexMap[startIdx]
    const origEnd = indexMap[endIdx - 1] + 1

    itemRanges.forEach((range) => {
      if (
        range.end > origStart &&
        range.start < origEnd &&
        !matchedItems.includes(range.item)
      ) {
        matchedItems.push(range.item)
      }
    })
  }

  // 1. Try exact full query match
  let matchIdx = normalizedFullText.indexOf(normalizedQuery)
  while (matchIdx !== -1) {
    addMatchRange(matchIdx, matchIdx + normalizedQuery.length)
    matchIdx = normalizedFullText.indexOf(normalizedQuery, matchIdx + 1)
  }

  // 2. Sliding window fallback if no exact matches found
  if (matchedItems.length === 0) {
    const cleanWords = cleanQuery
      .replace(/[\$\{\}_\^\\#`\[\]]/g, " ")
      .split(/\s+/)
      .map(w => w.replace(/[^a-z0-9]/gi, "").toLowerCase())
      .filter(w => w.length > 0 && !STOP_WORDS.has(w))

    const N = cleanWords.length
    if (N >= 3) {
      const maxWin = Math.min(N, 4)
      for (let K = maxWin; K >= 3; K--) {
        for (let i = 0; i <= N - K; i++) {
          const windowQuery = cleanWords.slice(i, i + K).join("")
          if (windowQuery.length >= 4) {
            const winIdx = normalizedFullText.indexOf(windowQuery)
            if (winIdx !== -1) {
              addMatchRange(winIdx, winIdx + windowQuery.length)
            }
          }
        }
        if (matchedItems.length > 0) {
          break
        }
      }
    }
  }

  return matchedItems
}
