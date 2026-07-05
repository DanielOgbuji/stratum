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
  width: number
  height: number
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
              console.log(`[pdf-highlight] Drawing highlights triggered for page ${pageNumber} | query: "${highlight.text}"`)
              const textContent = await page.getTextContent()
              const matchedGroups = findMatchingTextGroups(
                textContent.items as PdfTextItem[],
                highlight.text
              )

              console.log(`[pdf-highlight] findMatchingTextGroups returned ${matchedGroups.length} match groups.`)
              if (matchedGroups.length > 0) {
                context.save()

                matchedGroups.forEach((group, groupIdx) => {
                  const isPrimary = groupIdx === 0
                  const fillStyle = isPrimary ? "rgba(234, 179, 8, 0.3)" : "rgba(156, 163, 175, 0.15)"
                  const strokeStyle = isPrimary ? "rgba(234, 179, 8, 0.8)" : "rgba(156, 163, 175, 0.4)"

                  console.log(`[pdf-highlight] Rendering group ${groupIdx} | isPrimary: ${isPrimary} | items: ${group.length}`)
                  group.forEach((item) => {
                    const rect = getViewportRect(item, viewport)
                    if (isPrimary) {
                      primaryRects.push(rect)
                    }
                    context.fillStyle = fillStyle
                    context.fillRect(
                      rect.x - 2,
                      rect.y - 2,
                      rect.width + 4,
                      rect.height + 4
                    )
                    context.strokeStyle = strokeStyle
                    context.lineWidth = 1.5
                    context.strokeRect(
                      rect.x - 2,
                      rect.y - 2,
                      rect.width + 4,
                      rect.height + 4
                    )
                  })
                })

                context.restore()
              } else {
                console.log(`[pdf-highlight] Highlight failed: no matching text items found on page ${pageNumber} for query: "${highlight.text}"`)
              }
            }

            if (highlight.onRectsResolved && primaryRects.length > 0) {
              console.log(`[pdf-highlight] onRectsResolved: sending ${primaryRects.length} primary rects to anchor stepper.`)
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

export function findMatchingTextItems(items: PdfTextItem[], query: string): PdfTextItem[] {
  const groups = findMatchingTextGroups(items, query)
  const flat: PdfTextItem[] = []
  groups.forEach((group) => {
    group.forEach((item) => {
      if (!flat.includes(item)) {
        flat.push(item)
      }
    })
  })
  return flat
}

export function findMatchingTextGroups(items: PdfTextItem[], query: string): PdfTextItem[][] {
  const subQueries = query.split(";").map(q => q.trim()).filter(Boolean)
  const primaryGroup: PdfTextItem[] = []

  for (const subQuery of subQueries) {
    const subMatches = findMatchingTextSubItem(items, subQuery)
    if (subMatches.length > 0) {
      subMatches[0].forEach(item => {
        if (!primaryGroup.includes(item)) {
          primaryGroup.push(item)
        }
      })
    }
  }

  const result: PdfTextItem[][] = []
  if (primaryGroup.length > 0) {
    result.push(primaryGroup)
  }
  return result
}

function findMatchingTextSubItem(items: PdfTextItem[], query: string): PdfTextItem[][] {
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
  const matches: PdfTextItem[][] = []

  const addMatchRange = (startIdx: number, endIdx: number) => {
    if (startIdx >= indexMap.length || endIdx - 1 >= indexMap.length) return
    const origStart = indexMap[startIdx]
    const origEnd = indexMap[endIdx - 1] + 1

    const group: PdfTextItem[] = []
    itemRanges.forEach((range) => {
      if (range.end > origStart && range.start < origEnd) {
        group.push(range.item)
      }
    })
    if (group.length > 0) {
      matches.push(group)
    }
  }

  // 1. Try exact full query match
  let matchIdx = normalizedFullText.indexOf(normalizedQuery)
  while (matchIdx !== -1) {
    addMatchRange(matchIdx, matchIdx + normalizedQuery.length)
    matchIdx = normalizedFullText.indexOf(normalizedQuery, matchIdx + 1)
  }

  // 1b. Try fuzzy full query match if exact match failed
  if (matches.length === 0 && normalizedQuery.length >= 6) {
    const fuzzy = findFuzzyMatch(normalizedFullText, normalizedQuery, 0.75)
    if (fuzzy) {
      console.log(`[pdf-highlight] Fuzzy match found:`, fuzzy)
      addMatchRange(fuzzy.start, fuzzy.end)
    }
  }

  // 2. Sliding window fallback if no exact or fuzzy matches found
  if (matches.length === 0) {
    const cleanWords = cleanQuery
      .replace(/[\$\{\}_\^\\#`\[\]]/g, " ")
      .split(/\s+/)
      .map(w => w.replace(/[^a-z0-9]/gi, "").toLowerCase())
      .filter(w => w.length >= 2 && !STOP_WORDS.has(w))

    const N = cleanWords.length
    if (N >= 2) {
      const maxWin = Math.min(N, 5)
      for (let K = maxWin; K >= 2; K--) {
        for (let i = 0; i <= N - K; i++) {
          const windowQuery = cleanWords.slice(i, i + K).join("")
          if (windowQuery.length >= 3) {
            let winIdx = normalizedFullText.indexOf(windowQuery)
            while (winIdx !== -1) {
              addMatchRange(winIdx, winIdx + windowQuery.length)
              winIdx = normalizedFullText.indexOf(windowQuery, winIdx + 1)
            }
          }
        }
        if (matches.length > 0) {
          break
        }
      }
    }
  }

  // Stage 3 (individual word fallback) removed to only target phrases/sentences/quotes.

  return matches
}

function findFuzzyMatch(
  text: string,
  query: string,
  threshold = 0.75
): { start: number; end: number; score: number } | null {
  if (query.length === 0 || text.length < query.length) return null

  const queryChars = new Set(query)
  let bestScore = 0
  let bestStart = -1
  let bestEnd = -1

  const queryLen = query.length
  // Allow window size to vary slightly (queryLen - 2 to queryLen + 2)
  for (let lenOffset = -2; lenOffset <= 2; lenOffset++) {
    const winLen = queryLen + lenOffset
    if (winLen < 4 || winLen > text.length) continue

    for (let i = 0; i <= text.length - winLen; i++) {
      const windowText = text.substring(i, i + winLen)

      // Fast overlap filter: at least (threshold - 0.15) of chars must match
      let overlap = 0
      for (let j = 0; j < winLen; j++) {
        if (queryChars.has(windowText[j])) {
          overlap++
        }
      }
      if (overlap / winLen < threshold - 0.15) continue

      const dist = levenshteinDistance(windowText, query)
      const score = 1 - dist / Math.max(winLen, queryLen)
      if (score >= threshold && score > bestScore) {
        bestScore = score
        bestStart = i
        bestEnd = i + winLen
      }
    }
  }

  if (bestScore >= threshold) {
    return { start: bestStart, end: bestEnd, score: bestScore }
  }
  return null
}

function levenshteinDistance(a: string, b: string): number {
  const dp: number[][] = []
  for (let i = 0; i <= a.length; i++) {
    dp.push([i])
  }
  for (let j = 1; j <= b.length; j++) {
    dp[0].push(j)
  }
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
    }
  }
  return dp[a.length][b.length]
}
