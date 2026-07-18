import {
  normalizePagesToFetch,
  parsePinnedPageMentions,
  filterOutlineTree,
} from "./quester-prompts"
import { renderPageToPng } from "~/lib/pdf-render"
import type { PDFDocumentProxy, ResolvedOutlineItem } from "~/types/engine"
import { db, type PageEmbedding } from "~/lib/db"
import { cosineSimilarity } from "~/lib/math"
import { getEmbedding } from "./gemini-client"
import {
  buildTocSections,
  getOrBuildTocEmbeddings,
  findEnclosingSection,
} from "./chat-context-internals"
import type { TocSection } from "./chat-context-internals"

export {
  buildTocSections,
  compileSectionText,
  findEnclosingSection,
  getOrBuildPageEmbeddings,
  semanticSearchPages,
} from "./chat-context-internals"
export type { TocSection, PageEmbeddingParams } from "./chat-context-internals"

export interface GatherContextParams {
  text: string
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  pinnedPages: number[]
  activeVisualPages: number[]
  extractPageText: (page: number) => Promise<string | null>
  searchPages: (text: string, signal?: AbortSignal, allowedPages?: number[]) => Promise<{ page: number; score: number }[]>
  pdfDocument: PDFDocumentProxy | null
  /** Number of neighboring pages to include on each side of the current page */
  contextRange?: number
  documentFingerprint?: string | null
}

interface CollectPagesToFetchParams {
  currentPage: number
  pageCount: number
  contextRange: number
  mergedPinnedPages: number[]
  searchHits: { page: number; score: number }[]
  outline: ResolvedOutlineItem[] | null
}

function calculateKeywordDensity(query: string, sec: TocSection): number {
  const keywords = query.toLowerCase().split(/\s+/).filter((w) => w.length >= 3)
  if (keywords.length === 0) return 0
  
  const searchString = `${sec.title} ${sec.parentTitle ?? ""} ${sec.subtopics.join(" ")}`.toLowerCase()
  let matches = 0
  for (const keyword of keywords) {
    if (searchString.includes(keyword)) {
      matches++
    }
  }
  return matches / keywords.length
}

export async function routeQueryToPages({
  text,
  outline,
  pageCount,
  documentFingerprint,
}: {
  text: string
  outline: ResolvedOutlineItem[] | null
  pageCount: number
  documentFingerprint?: string | null
}): Promise<number[] | null> {
  if (!outline || outline.length === 0) return null

  const sections = buildTocSections(outline, pageCount)
  if (sections.length === 0) return null

  let queryVector: number[] | null = null
  let sectionVectors: Record<number, number[]> = {}

  if (documentFingerprint) {
    try {
      sectionVectors = await getOrBuildTocEmbeddings(documentFingerprint, sections)
      if (Object.keys(sectionVectors).length > 0) {
        queryVector = await getEmbedding(text)
      }
    } catch (error) {
      console.warn("[HybridRouter] Failed to acquire embeddings for routing:", error)
    }
  }

  const queryWordsCount = text.trim().split(/\s+/).filter(Boolean).length
  const embedWeight = queryWordsCount <= 2 ? 0.3 : 0.6
  const keywordWeight = queryWordsCount <= 2 ? 0.7 : 0.4

  const scoredSections = sections.map((sec) => {
    let simScore = 0
    if (queryVector && sectionVectors[sec.index]) {
      simScore = cosineSimilarity(queryVector, sectionVectors[sec.index])
    }
    const kwScore = calculateKeywordDensity(text, sec)
    const finalScore = simScore * embedWeight + kwScore * keywordWeight
    return { section: sec, score: finalScore }
  })

  scoredSections.sort((a, b) => b.score - a.score)
  console.debug(`[HybridRouter] Ranked sections:`, scoredSections.slice(0, 5).map(s => `${s.section.title}(score:${s.score.toFixed(2)}, range:${s.section.startPage}-${s.section.endPage})`))

  const topSections = scoredSections.slice(0, 3)
  const allowedPages = new Set<number>()
  for (const item of topSections) {
    for (let p = item.section.startPage; p <= item.section.endPage; p++) {
      allowedPages.add(p)
    }
  }

  return Array.from(allowedPages)
}

async function searchPagesWithTimeout(
  searchPages: GatherContextParams["searchPages"],
  text: string,
  allowedPages: number[] | undefined
): Promise<{ searchHits: { page: number; score: number }[]; timedOut: boolean }> {
  const searchTimeoutController = new AbortController()
  const searchPromise = searchPages(text, searchTimeoutController.signal, allowedPages)
    .catch(() => [] as { page: number; score: number }[])

  let timedOut = false
  const timeout = new Promise<{ page: number; score: number }[]>((resolve) =>
    setTimeout(() => {
      timedOut = true
      searchTimeoutController.abort()
      resolve([])
    }, 2000)
  )

  const searchHits = await Promise.race([searchPromise, timeout])
  return { searchHits, timedOut }
}

function collectPagesToFetch({ currentPage, pageCount, contextRange, mergedPinnedPages, searchHits, outline }: CollectPagesToFetchParams): number[] {
  const pagesToFetch: number[] = []
  const addPage = (p: number) => {
    if (p >= 1 && p <= pageCount && !pagesToFetch.includes(p)) pagesToFetch.push(p)
  }

  const section = outline ? findEnclosingSection(outline, currentPage, pageCount) : null
  const rangeStart = section ? section.start : Math.max(1, currentPage - contextRange)
  const rangeEnd = section ? section.end : Math.min(pageCount, currentPage + contextRange)
  for (let p = rangeStart; p <= rangeEnd; p++) {
    addPage(p)
  }

  for (const page of mergedPinnedPages) addPage(page)

  if (searchHits && searchHits.length > 0) {
    const topHits = searchHits.slice(0, 5)
    for (const hit of topHits) {
      addPage(hit.page)
      addPage(hit.page - 1)
      addPage(hit.page + 1)
    }
  }

  return pagesToFetch
}

interface BuildPageTextsParams {
  uniquePages: number[]
  fullPagesSet: Set<number>
  query: string
  fingerprint: string | null | undefined
  outline: ResolvedOutlineItem[] | null
  extractPageText: GatherContextParams["extractPageText"]
}

async function buildPageTexts({
  uniquePages,
  fullPagesSet,
  query,
  fingerprint,
  outline,
  extractPageText,
}: BuildPageTextsParams): Promise<{ contextText: string; imageOnlyPages: number[] }> {
  const imageOnlyPages: number[] = []

  // 1. Fetch all page embeddings (chunks) for search pages in one go to avoid N+1 queries
  const searchPageNumbers = uniquePages.filter((p) => !fullPagesSet.has(p))
  let searchEmbeds: PageEmbedding[] = []
  if (searchPageNumbers.length > 0 && fingerprint) {
    try {
      searchEmbeds = await db.pageEmbeddings
        .where("fingerprint")
        .equals(fingerprint)
        .and((x) => searchPageNumbers.includes(x.pageNumber))
        .toArray()
    } catch (error) {
      console.warn("[buildPageTexts] Failed to load search page embeddings:", error)
    }
  }

  const extraContexts = await Promise.all(
    uniquePages.map(async (pageNum) => {
      const outlineTitle = outline?.find((o) => o.pageNumber === pageNum)?.title ?? `Page ${pageNum}`

      // If this is a full context page, fetch its complete text
      if (fullPagesSet.has(pageNum)) {
        const pageText = await extractPageText(pageNum)
        if (pageText && pageText.trim().length > 0) {
          return `[Page ${pageNum} (${outlineTitle})]\n${pageText}`
        }
        imageOnlyPages.push(pageNum)
        return `[Page ${pageNum} (${outlineTitle})]\n[No extractable text - page image rendered for visual inspection]`
      }

      // If it is a search hit page, find the most relevant chunks instead of full text
      const pageChunks = searchEmbeds.filter((emb) => emb.pageNumber === pageNum)
      if (pageChunks.length > 0) {
        try {
          const queryVector = await getEmbedding(query)
          // Extract keywords for lexical boost (ignore very short words)
          const keywords = query.toLowerCase().split(/\s+/).filter((w) => w.length > 2)

          const chunksWithScores = pageChunks.map((chunk) => {
            const baseScore = chunk.vector && chunk.vector.length > 0 ? cosineSimilarity(queryVector, chunk.vector) : 0

            let boost = 0
            if (baseScore > 0 && keywords.length > 0) {
              const chunkLower = chunk.text.toLowerCase()
              const matchingKws = keywords.filter((kw) => chunkLower.includes(kw)).length
              boost = (matchingKws / keywords.length) * 0.1 // Max +0.1 boost
            }

            return {
              text: chunk.text,
              chunkIndex: chunk.chunkIndex,
              score: baseScore + boost,
            }
          })

          chunksWithScores.sort((a, b) => b.score - a.score)
          const topChunks = chunksWithScores
            .slice(0, 2)
            .filter((c) => c.text && c.text.trim().length > 0)

          if (topChunks.length > 0) {
            // Sort chronologically by chunkIndex to maintain correct reading order
            topChunks.sort((a, b) => a.chunkIndex - b.chunkIndex)
            return topChunks
              .map((c) => `[Page ${pageNum} Match (Chunk #${c.chunkIndex + 1}) (${outlineTitle})]\n... ${c.text} ...`)
              .join("\n")
          }
        } catch (error) {
          console.warn("[buildPageTexts] Failed to score chunks with embedding, falling back to substring check", error)
        }

        // Fallback: simple case-insensitive keyword search check
        const keywords = query.toLowerCase().split(/\s+/)
        const chunksWithKeywordHits = pageChunks.map((chunk) => {
          const chunkLower = chunk.text.toLowerCase()
          const hits = keywords.filter((kw) => chunkLower.includes(kw)).length
          return { text: chunk.text, chunkIndex: chunk.chunkIndex, hits }
        })

        chunksWithKeywordHits.sort((a, b) => b.hits - a.hits)
        const topKeywordChunks = chunksWithKeywordHits
          .slice(0, 2)
          .filter((c) => c.text && c.text.trim().length > 0)

        if (topKeywordChunks.length > 0) {
          // Sort chronologically by chunkIndex to maintain correct reading order
          topKeywordChunks.sort((a, b) => a.chunkIndex - b.chunkIndex)
          return topKeywordChunks
            .map((c) => `[Page ${pageNum} Match (Chunk #${c.chunkIndex + 1}) (${outlineTitle})]\n... ${c.text} ...`)
            .join("\n")
        }
      }

      // Fallback: extract full page text if no chunks are stored
      const pageText = await extractPageText(pageNum)
      if (pageText && pageText.trim().length > 0) {
        return `[Page ${pageNum} (${outlineTitle})]\n${pageText}`
      }
      imageOnlyPages.push(pageNum)
      return `[Page ${pageNum} (${outlineTitle})]\n[No extractable text - page image rendered for visual inspection]`
    })
  )

  return { contextText: extraContexts.filter(Boolean).join("\n\n"), imageOnlyPages }
}

async function capturePageVisuals(
  pdfDocument: PDFDocumentProxy | null,
  pagesToCapture: number[]
): Promise<{ inlineData: { mimeType: string; data: string } }[]> {
  if (!pdfDocument || pagesToCapture.length === 0) return []
  const parts = await Promise.all(
    pagesToCapture.map(async (pageNum) => {
      try {
        const dataUrl = await renderPageToPng(pdfDocument, pageNum, 800)
        const base64Data = dataUrl.split(",")[1]
        return { inlineData: { mimeType: "image/png" as const, data: base64Data } }
      } catch (error) {
        console.error(`[gatherChatContext] Failed to capture visual for page ${pageNum}:`, error)
        return null
      }
    })
  )
  return parts.filter((p): p is NonNullable<typeof p> => p !== null)
}

export async function gatherChatContext({
  text,
  currentPage,
  pageCount,
  outline,
  pinnedPages,
  activeVisualPages,
  extractPageText,
  searchPages,
  pdfDocument,
  contextRange = 5,
  documentFingerprint,
}: GatherContextParams) {
  console.debug(`[gatherChatContext] Entering baseline context gathering for query: "${text}" | currentPage: ${currentPage} | pinnedPages: [${pinnedPages.join(", ")}] | activeVisualPages: [${activeVisualPages.join(", ")}] | contextRange: ${contextRange}`)

  const typedPinnedPages = parsePinnedPageMentions(text, pageCount)
  const mergedPinnedPages = Array.from(new Set([...pinnedPages, ...typedPinnedPages]))
  if (typedPinnedPages.length > 0) {
    console.debug(`[gatherChatContext] Detected page mentions in query text: [${typedPinnedPages.join(", ")}]`)
  }

  let allowedPages: number[] | undefined = undefined
  if (outline && documentFingerprint) {
    const pages = await routeQueryToPages({ text, outline, pageCount, documentFingerprint })
    if (pages) allowedPages = pages
  }

  const { searchHits, timedOut } = await searchPagesWithTimeout(searchPages, text, allowedPages)
  const searchTimedOut = timedOut
  if (searchTimedOut) {
    console.debug(`[gatherChatContext] Pre-query search timed out (2s), proceeding with neighbors only`)
  } else {
    console.debug(`[gatherChatContext] Pre-query search found ${searchHits.length} hits:`, searchHits.slice(0, 10))
  }

  const pagesToFetch = collectPagesToFetch({ currentPage, pageCount, contextRange, mergedPinnedPages, searchHits, outline })
  console.debug(`[gatherChatContext] Baseline pages selected for retrieval: [${pagesToFetch.join(", ")}]`)

  // Define fullPagesSet: pages that represent visual/pinned/surrounding context to load in full
  const fullPagesSet = new Set<number>()
  const section = outline ? findEnclosingSection(outline, currentPage, pageCount) : null
  const rangeStart = section ? section.start : Math.max(1, currentPage - contextRange)
  const rangeEnd = section ? section.end : Math.min(pageCount, currentPage + contextRange)
  for (let p = rangeStart; p <= rangeEnd; p++) {
    fullPagesSet.add(p)
  }
  for (const page of mergedPinnedPages) {
    fullPagesSet.add(page)
  }

  const uniquePages = normalizePagesToFetch(pagesToFetch, pageCount)
  const { contextText, imageOnlyPages } = await buildPageTexts({
    uniquePages,
    fullPagesSet,
    query: text,
    fingerprint: documentFingerprint,
    outline,
    extractPageText,
  })
  const filteredOutline = filterOutlineTree(outline, uniquePages)
  console.debug(`[gatherChatContext] Completed baseline context build | total text context length: ${contextText.length} chars`)

  const pagesToCapture = Array.from(new Set([...activeVisualPages, ...imageOnlyPages, currentPage]))
  if (pagesToCapture.length > 0) {
    console.debug(`[gatherChatContext] Rendering page screenshots for: [${pagesToCapture.join(", ")}]`)
  }
  const visualParts = await capturePageVisuals(pdfDocument, pagesToCapture)

  return {
    uniquePages,
    contextText,
    visualParts,
    filteredOutline,
    pagesToCapture,
    searchTimedOut,
  }
}

export interface SearchRetrievalParams {
  query: string
  pdfDocument: PDFDocumentProxy | null
  outline: ResolvedOutlineItem[] | null
  pageCount: number
  searchPages: (query: string, signal?: AbortSignal, allowedPages?: number[]) => Promise<{ page: number; score: number }[]>
  extractPageText: (page: number) => Promise<string | null>
  documentFingerprint?: string | null
}

export async function executeSearchRetrieval({
  query,
  pdfDocument: _pdfDocument,
  outline,
  pageCount,
  searchPages,
  extractPageText,
  documentFingerprint,
}: SearchRetrievalParams): Promise<{ pages: number[]; contextText: string; filteredOutline: ResolvedOutlineItem[] }> {
  console.debug(`[executeSearchRetrieval] Executing search retrieval for query: "${query}"`)
  
  let allowedPages: number[] | undefined = undefined
  if (outline && documentFingerprint) {
    const pages = await routeQueryToPages({
      text: query,
      outline,
      pageCount,
      documentFingerprint,
    })
    if (pages) allowedPages = pages
  }

  const keywordResults = await searchPages(query, undefined, allowedPages)
  const pagesSet = new Set<number>()

  for (const res of keywordResults) {
    if (pagesSet.size >= 10) break
    const p = res.page
    if (p >= 1 && p <= pageCount) {
      pagesSet.add(p)
    }
    if (pagesSet.size >= 10) break
    const nextP = p + 1
    if (nextP >= 1 && nextP <= pageCount) {
      pagesSet.add(nextP)
    }
  }

  const sortedPages = Array.from(pagesSet).sort((a, b) => a - b)
  console.debug(`[executeSearchRetrieval] Expanded & chronological pages: [${sortedPages.join(", ")}]`)

  const fullPagesSet = new Set<number>() // All of these are search hits, none are surrounding visual pages
  const { contextText } = await buildPageTexts({
    uniquePages: sortedPages,
    fullPagesSet,
    query,
    fingerprint: documentFingerprint,
    outline,
    extractPageText,
  })

  const filteredOutline = filterOutlineTree(outline, sortedPages)

  return {
    pages: sortedPages,
    contextText,
    filteredOutline,
  }
}
