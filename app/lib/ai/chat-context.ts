import {
  normalizePagesToFetch,
  parsePinnedPageMentions,
  filterOutlineTree,
} from "./quester-prompts"
import { renderPageToPng } from "~/lib/pdf-render"
import type { PDFDocumentProxy, ResolvedOutlineItem } from "~/types/engine"
import { db } from "~/lib/db"
import { cosineSimilarity } from "~/lib/math"
import { fetchGeminiEmbedding, fetchGeminiEmbeddingsBatch } from "./gemini-client"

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

export interface TocSection {
  index: number
  title: string
  startPage: number
  endPage: number
  parentTitle?: string
  subtopics: string[]
}

export function buildTocSections(
  items: ResolvedOutlineItem[] | null,
  pageCount: number
): TocSection[] {
  if (!items || items.length === 0) return []

  const sections: TocSection[] = []
  let globalIndex = 0

  function traverse(
    outlineItems: ResolvedOutlineItem[],
    parentTitle?: string
  ) {
    for (const item of outlineItems) {
      if (typeof item.pageNumber === "number") {
        const subtopics = item.items
          .map((sub) => sub.title)
          .filter(Boolean)

        sections.push({
          index: globalIndex++,
          title: item.title,
          startPage: item.pageNumber,
          endPage: pageCount,
          parentTitle,
          subtopics,
        })
      }

      if (item.items.length > 0) {
        traverse(item.items, item.title)
      }
    }
  }

  traverse(items)

  sections.sort((a, b) => a.startPage - b.startPage)

  for (let i = 0; i < sections.length; i++) {
    let nextHigherStartPage = pageCount
    for (let j = i + 1; j < sections.length; j++) {
      if (sections[j].startPage > sections[i].startPage) {
        nextHigherStartPage = sections[j].startPage - 1
        break
      }
    }
    sections[i].endPage = nextHigherStartPage
  }

  return sections
}

export function compileSectionText(sec: TocSection): string {
  const parts: string[] = []
  if (sec.parentTitle) {
    parts.push(`Parent Topic: ${sec.parentTitle}`)
  }
  parts.push(`Topic: ${sec.title}`)
  parts.push(`Pages: ${sec.startPage}-${sec.endPage}`)
  if (sec.subtopics.length > 0) {
    parts.push(`Subtopics: ${sec.subtopics.join(", ")}`)
  }
  return parts.join("\n")
}

export async function getOrBuildTocEmbeddings(
  fingerprint: string,
  sections: TocSection[]
): Promise<Record<number, number[]>> {
  const vectorsMap: Record<number, number[]> = {}
  if (!fingerprint || sections.length === 0) return vectorsMap

  try {
    const cached = await db.tocEmbeddings
      .where("fingerprint")
      .equals(fingerprint)
      .toArray()

    const CURRENT_VERSION = 1
    const validCached = cached.filter((c) => c.version === CURRENT_VERSION)

    if (validCached.length === sections.length) {
      console.log(`[HybridRouter] Using cached TOC embeddings for fingerprint: ${fingerprint}`)
      for (const item of validCached) {
        vectorsMap[item.sectionIndex] = item.vector
      }
      return vectorsMap
    }

    console.log(`[HybridRouter] Cache invalid/missing. Generating embeddings for ${sections.length} sections...`)
    await db.tocEmbeddings.where("fingerprint").equals(fingerprint).delete()

    const texts = sections.map(compileSectionText)
    const vectors = await fetchGeminiEmbeddingsBatch(texts)

    const now = Date.now()
    const dbEntries = sections.map((sec, idx) => ({
      fingerprint,
      sectionIndex: sec.index,
      vector: vectors[idx],
      lastUpdated: now,
      version: CURRENT_VERSION,
    }))

    await db.tocEmbeddings.bulkAdd(dbEntries)
    
    for (let i = 0; i < sections.length; i++) {
      vectorsMap[sections[i].index] = vectors[i]
    }
  } catch (err) {
    console.error("[HybridRouter] Failed to build TOC embeddings:", err)
  }
  return vectorsMap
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
        queryVector = await fetchGeminiEmbedding(text)
      }
    } catch (err) {
      console.warn("[HybridRouter] Failed to acquire embeddings for routing:", err)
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
  console.log(`[HybridRouter] Ranked sections:`, scoredSections.slice(0, 5).map(s => `${s.section.title}(score:${s.score.toFixed(2)}, range:${s.section.startPage}-${s.section.endPage})`))

  const topSections = scoredSections.slice(0, 3)
  const allowedPages = new Set<number>()
  for (const item of topSections) {
    for (let p = item.section.startPage; p <= item.section.endPage; p++) {
      allowedPages.add(p)
    }
  }

  return Array.from(allowedPages)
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
  console.log(`[gatherChatContext] Entering baseline context gathering for query: "${text}" | currentPage: ${currentPage} | pinnedPages: [${pinnedPages.join(", ")}] | activeVisualPages: [${activeVisualPages.join(", ")}] | contextRange: ${contextRange}`)
  
  const typedPinnedPages = parsePinnedPageMentions(text, pageCount)
  const mergedPinnedPages = Array.from(new Set([...pinnedPages, ...typedPinnedPages]))
  if (typedPinnedPages.length > 0) {
    console.log(`[gatherChatContext] Detected page mentions in query text: [${typedPinnedPages.join(", ")}]`)
  }

  // 1. Semantic routing
  let allowedPages: number[] | undefined = undefined
  if (outline && documentFingerprint) {
    const pages = await routeQueryToPages({
      text,
      outline,
      pageCount,
      documentFingerprint,
    })
    if (pages) allowedPages = pages
  }

  // 2. Local search with 2s timeout
  let searchHits: { page: number; score: number }[]
  let searchTimedOut = false
  const searchTimeoutController = new AbortController()

  const searchPromise = searchPages(text, searchTimeoutController.signal, allowedPages)
    .catch(() => [] as { page: number; score: number }[])

  const timeout = new Promise<{ page: number; score: number }[]>(
    (resolve) => setTimeout(() => {
      searchTimedOut = true
      searchTimeoutController.abort()
      resolve([])
    }, 2000)
  )

  searchHits = await Promise.race([searchPromise, timeout])
  if (searchTimedOut) {
    console.log(`[gatherChatContext] Pre-query search timed out (2s), proceeding with neighbors only`)
  } else {
    console.log(`[gatherChatContext] Pre-query search found ${searchHits.length} hits:`, searchHits.slice(0, 10))
  }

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

  mergedPinnedPages.forEach(addPage)

  if (searchHits && searchHits.length > 0) {
    const topHits = searchHits.slice(0, 5)
    for (const hit of topHits) {
      addPage(hit.page)
      addPage(hit.page - 1)
      addPage(hit.page + 1)
    }
    console.log(`[gatherChatContext] Search hits merged into pages: [${topHits.map(h => `${h.page}(s:${h.score.toFixed(1)})`).join(", ")}]`)
  }

  console.log(`[gatherChatContext] Baseline pages selected for retrieval: [${pagesToFetch.join(", ")}]`)

  const uniquePages = normalizePagesToFetch(pagesToFetch, pageCount)
  const imageOnlyPages: number[] = []
  const extraContexts = await Promise.all(
    uniquePages.map(async (pageNum) => {
      const outlineTitle =
        outline?.find((o) => o.pageNumber === pageNum)?.title ?? `Page ${pageNum}`
      const pageText = await extractPageText(pageNum)
      if (pageText && pageText.trim().length > 0) {
        console.log(`[gatherChatContext] Attaching FULL text for page ${pageNum} (${outlineTitle}) | length: ${pageText.length} chars`)
        return `[Page ${pageNum} (${outlineTitle})]\n${pageText}`
      }
      console.log(`[gatherChatContext] No extractable text for page ${pageNum} (${outlineTitle}). Flagging for visual capture fallback.`)
      imageOnlyPages.push(pageNum)
      return `[Page ${pageNum} (${outlineTitle})]\n[No extractable text - page image rendered for visual inspection]`
    })
  )

  const contextText = extraContexts.filter(Boolean).join("\n\n")
  const filteredOutline = filterOutlineTree(outline, uniquePages)
  console.log(`[gatherChatContext] Completed baseline context build | total text context length: ${contextText.length} chars`)

  const pagesToCapture = Array.from(new Set([...activeVisualPages, ...imageOnlyPages, currentPage]))
  if (pagesToCapture.length > 0) {
    console.log(`[gatherChatContext] Rendering page screenshots for: [${pagesToCapture.join(", ")}]`)
  }
  let visualParts: { inlineData: { mimeType: string; data: string } }[] = []
  if (pdfDocument) {
    visualParts = await Promise.all(
      pagesToCapture.map(async (pageNum) => {
        try {
          const dataUrl = await renderPageToPng(pdfDocument, pageNum, 800)
          const base64Data = dataUrl.split(",")[1]
          return {
            inlineData: {
              mimeType: "image/png",
              data: base64Data,
            },
          }
        } catch (error) {
          console.error(`[gatherChatContext] Failed to capture visual for page ${pageNum}:`, error)
          return null
        }
      })
    ).then((parts) =>
      parts.filter(
        (p): p is { inlineData: { mimeType: string; data: string } } => p !== null
      )
    )
  }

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
  console.log(`[executeSearchRetrieval] Executing search retrieval for query: "${query}"`)
  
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
  console.log(`[executeSearchRetrieval] Expanded & chronological pages: [${sortedPages.join(", ")}]`)

  const textBlocks = await Promise.all(
    sortedPages.map(async (pageNum) => {
      const pageText = await extractPageText(pageNum)
      if (pageText) {
        const outlineTitle = outline?.find((o) => o.pageNumber === pageNum)?.title ?? `Page ${pageNum}`
        return `[Page ${pageNum} (TOC Section: "${outlineTitle}")]\n${pageText}`
      }
      return null
    })
  ).then((results) => results.filter((res): res is string => res !== null))

  const contextText = textBlocks.join("\n\n")
  const filteredOutline = filterOutlineTree(outline, sortedPages)

  return {
    pages: sortedPages,
    contextText,
    filteredOutline,
  }
}

export function findEnclosingSection(
  outline: ResolvedOutlineItem[],
  currentPage: number,
  pageCount: number
): { start: number; end: number } | null {
  const flatItems: { pageNumber: number; depth: number }[] = []

  function walk(items: ResolvedOutlineItem[], depth: number) {
    for (const item of items) {
      if (item.pageNumber != null) {
        flatItems.push({ pageNumber: item.pageNumber, depth })
      }
      walk(item.items, depth + 1)
    }
  }

  walk(outline, 0)
  if (flatItems.length === 0) return null

  flatItems.sort((a, b) => a.pageNumber - b.pageNumber)

  let bestIdx = -1
  for (let i = 0; i < flatItems.length; i++) {
    const item = flatItems[i]
    if (item.pageNumber <= currentPage) {
      if (bestIdx === -1) {
        bestIdx = i
      } else {
        const bestItem = flatItems[bestIdx]
        if (item.pageNumber > bestItem.pageNumber) {
          bestIdx = i
        } else if (item.pageNumber === bestItem.pageNumber && item.depth >= bestItem.depth) {
          bestIdx = i
        }
      }
    }
  }

  if (bestIdx === -1) return null

  const sectionStart = flatItems[bestIdx].pageNumber
  const bestDepth = flatItems[bestIdx].depth
  let sectionEnd = pageCount
  for (let i = bestIdx + 1; i < flatItems.length; i++) {
    if (flatItems[i].depth <= bestDepth) {
      sectionEnd = flatItems[i].pageNumber - 1
      break
    }
  }

  return { start: sectionStart, end: sectionEnd }
}
