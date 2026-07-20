import type { ResolvedOutlineItem } from "~/types/engine"
import { db } from "~/lib/db"
import { cosineSimilarity } from "~/lib/math"
import { getEmbedding, getEmbeddings, getEmbeddingsForBatch } from "./gemini-client"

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

    const CURRENT_VERSION = 2
    const validCached = cached.filter((c) => c.version === CURRENT_VERSION)

    if (validCached.length === sections.length) {
      console.debug(`[HybridRouter] Using cached TOC embeddings for fingerprint: ${fingerprint}`)
      for (const item of validCached) {
        vectorsMap[item.sectionIndex] = item.vector
      }
      return vectorsMap
    }

    console.debug(`[HybridRouter] Cache invalid/missing. Generating embeddings for ${sections.length} sections...`)
    await db.tocEmbeddings.where("fingerprint").equals(fingerprint).delete()

    const texts = sections.map(compileSectionText)
    const vectors = await getEmbeddings(texts)

    const now = Date.now()
    const dbEntries = sections.map((sec, idx) => ({
      fingerprint,
      sectionIndex: sec.index,
      vector: vectors[idx],
      lastUpdated: now,
      version: CURRENT_VERSION,
    }))

    await db.tocEmbeddings.bulkAdd(dbEntries)

    for (const [i, section] of sections.entries()) {
      vectorsMap[section.index] = vectors[i]
    }
  } catch (error) {
    console.error("[HybridRouter] Failed to build TOC embeddings:", error)
  }
  return vectorsMap
}

function flattenOutlineItems(
  items: ResolvedOutlineItem[],
  depth: number
): { pageNumber: number; depth: number }[] {
  const flat: { pageNumber: number; depth: number }[] = []
  for (const item of items) {
    if (item.pageNumber != null) {
      flat.push({ pageNumber: item.pageNumber, depth })
    }
    flat.push(...flattenOutlineItems(item.items, depth + 1))
  }
  return flat
}

function findBestSectionIndex(
  flatItems: { pageNumber: number; depth: number }[],
  currentPage: number
): number {
  let bestIdx = -1
  for (let i = 0; i < flatItems.length; i++) {
    const item = flatItems[i]
    if (item.pageNumber <= currentPage) {
      if (bestIdx === -1) {
        bestIdx = i
      } else {
        const bestItem = flatItems[bestIdx]
        if (
          item.pageNumber > bestItem.pageNumber ||
          (item.pageNumber === bestItem.pageNumber && item.depth >= bestItem.depth)
        ) {
          bestIdx = i
        }
      }
    }
  }
  return bestIdx
}

function findSectionEnd(
  flatItems: { pageNumber: number; depth: number }[],
  bestIdx: number,
  pageCount: number
): number {
  const bestDepth = flatItems[bestIdx].depth
  for (let i = bestIdx + 1; i < flatItems.length; i++) {
    if (flatItems[i].depth <= bestDepth) {
      return flatItems[i].pageNumber - 1
    }
  }
  return pageCount
}

export function findEnclosingSection(
  outline: ResolvedOutlineItem[],
  currentPage: number,
  pageCount: number
): { start: number; end: number } | null {
  const flatItems = flattenOutlineItems(outline, 0)
  if (flatItems.length === 0) return null

  flatItems.sort((a, b) => a.pageNumber - b.pageNumber)

  const bestIdx = findBestSectionIndex(flatItems, currentPage)
  if (bestIdx === -1) return null

  const sectionStart = flatItems[bestIdx].pageNumber
  const sectionEnd = findSectionEnd(flatItems, bestIdx, pageCount)
  return { start: sectionStart, end: sectionEnd }
}

export function chunkText(text: string, maxLength = 1000, overlap = 200): string[] {
  if (text.length <= maxLength) return [text.trim()]

  const chunks: string[] = []
  let start = 0

  while (start < text.length) {
    let end = start + maxLength

    if (end < text.length) {
      // Look back for a word boundary (space) to avoid cutting words
      const searchLimit = Math.max(start, end - 100)
      const lastSpace = text.lastIndexOf(" ", end)
      if (lastSpace > searchLimit) {
        end = lastSpace
      }
    }

    const chunk = text.slice(start, end).trim()
    if (chunk.length > 0) {
      chunks.push(chunk)
    }

    // Move start back by the overlap size to maintain context
    const nextStart = end - overlap
    // Ensure we always make progress to prevent infinite loops
    start = nextStart > start ? nextStart : end
  }

  return chunks
}

interface BatchIndexingContext {
  fingerprint: string
  pageCount: number
  extractPageText: (page: number) => Promise<string | null>
  onProgress: (progress: number) => void
  abortSignal?: AbortSignal
  uniqueIndexedPages: Set<number>
  version: number
  batchSize: number
}

function collectBatchPages(ctx: BatchIndexingContext, p: number): number[] {
  const batchPages: number[] = []
  for (let i = 0; i < ctx.batchSize; i++) {
    const pageNum = p + i
    if (pageNum <= ctx.pageCount && !ctx.uniqueIndexedPages.has(pageNum)) {
      batchPages.push(pageNum)
    }
  }
  return batchPages
}

function buildChunksFromTexts(
  pageTexts: { pageNum: number; text: string | null }[]
): { pageNum: number; chunkText: string }[] {
  const chunks: { pageNum: number; chunkText: string }[] = []
  for (const { pageNum, text } of pageTexts) {
    if (text && text.trim().length > 0) {
      for (const chunk of chunkText(text)) {
        const enriched = `[Page ${pageNum}] ${chunk}`
        chunks.push({ pageNum, chunkText: enriched })
      }
    }
  }
  return chunks
}

async function persistChunkEmbeddings(
  ctx: BatchIndexingContext,
  allChunksToEmbed: { pageNum: number; chunkText: string }[]
): Promise<void> {
  if (allChunksToEmbed.length === 0) return
  const vectors = await getEmbeddingsForBatch(allChunksToEmbed.map((item) => item.chunkText))
  const now = Date.now()
  const dbEntries = allChunksToEmbed.map((item, idx) => ({
    fingerprint: ctx.fingerprint,
    pageNumber: item.pageNum,
    chunkIndex: idx,
    text: item.chunkText,
    vector: vectors[idx],
    lastUpdated: now,
    version: ctx.version,
  }))
  await db.pageEmbeddings.bulkAdd(dbEntries)
}

async function processPageBatch(
  ctx: BatchIndexingContext,
  p: number,
): Promise<boolean> {
  if (ctx.abortSignal?.aborted) {
    console.debug(`[BackgroundIndexer] Indexing aborted for document: ${ctx.fingerprint}`)
    return false
  }

  const batchPages = collectBatchPages(ctx, p)
  if (batchPages.length === 0) {
    const lastPageInBatch = Math.min(p + ctx.batchSize - 1, ctx.pageCount)
    ctx.onProgress(Math.round((lastPageInBatch / ctx.pageCount) * 100))
    return true
  }

  const pageTexts = await Promise.all(
    batchPages.map(async (pageNum) => {
      const text = await ctx.extractPageText(pageNum)
      return { pageNum, text }
    })
  )

  const allChunksToEmbed = buildChunksFromTexts(pageTexts)
  await persistChunkEmbeddings(ctx, allChunksToEmbed)

  for (const { pageNum, text } of pageTexts) {
    if (!text || text.trim().length === 0) {
      await db.pageEmbeddings.add({
        fingerprint: ctx.fingerprint,
        pageNumber: pageNum,
        chunkIndex: 0,
        text: "",
        vector: [],
        lastUpdated: Date.now(),
        version: ctx.version,
      })
    }
    ctx.uniqueIndexedPages.add(pageNum)
  }

  const lastPageInBatch = Math.min(p + ctx.batchSize - 1, ctx.pageCount)
  ctx.onProgress(Math.round((lastPageInBatch / ctx.pageCount) * 100))
  return true
}

export interface PageEmbeddingParams {
  fingerprint: string
  pageCount: number
  extractPageText: (page: number) => Promise<string | null>
  onProgress: (progress: number) => void
  abortSignal?: AbortSignal
}

export async function getOrBuildPageEmbeddings({
  fingerprint,
  pageCount,
  extractPageText,
  onProgress,
  abortSignal,
}: PageEmbeddingParams): Promise<void> {
  if (!fingerprint || pageCount === 0) return

  const CURRENT_VERSION = 2
  try {
    const allEmbeds = await db.pageEmbeddings
      .where("fingerprint")
      .equals(fingerprint)
      .and((x) => x.version === CURRENT_VERSION)
      .toArray()

    const uniqueIndexedPages = new Set(allEmbeds.map((item) => item.pageNumber))

    if (uniqueIndexedPages.size === pageCount) {
      console.debug(`[BackgroundIndexer] Document ${fingerprint} is already fully indexed.`)
      onProgress(100)
      return
    }

    console.debug(`[BackgroundIndexer] Starting background indexing for document: ${fingerprint}. Indexed pages: ${uniqueIndexedPages.size}/${pageCount}`)

    const indexingCtx: BatchIndexingContext = {
      fingerprint,
      pageCount,
      extractPageText,
      onProgress,
      abortSignal,
      uniqueIndexedPages,
      version: CURRENT_VERSION,
      batchSize: 20,
    }
    for (let p = 1; p <= pageCount; p += indexingCtx.batchSize) {
      const shouldContinue = await processPageBatch(indexingCtx, p)
      if (!shouldContinue) return
    }

    console.debug(`[BackgroundIndexer] Indexing completed for document: ${fingerprint}`)
  } catch (error) {
    console.error("[BackgroundIndexer] Failed indexing document:", error)
  }
}

export async function semanticSearchPages(
  query: string,
  fingerprint: string,
  limit = 5
): Promise<{ page: number; score: number }[]> {
  try {
    const queryVector = await getEmbedding(query)
    const allEmbeddings = await db.pageEmbeddings
      .where("fingerprint")
      .equals(fingerprint)
      .and((x) => x.vector && x.vector.length > 0)
      .toArray()

    if (allEmbeddings.length === 0) return []

    const pageScores: Record<number, number> = {}

    for (const emb of allEmbeddings) {
      const score = cosineSimilarity(queryVector, emb.vector)
      if (pageScores[emb.pageNumber] === undefined || score > pageScores[emb.pageNumber]) {
        pageScores[emb.pageNumber] = score
      }
    }

    return Object.entries(pageScores)
      .map(([pageStr, score]) => ({
        page: Number.parseInt(pageStr, 10),
        score,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
  } catch (error) {
    console.error("[SemanticSearch] Failed to search page embeddings:", error)
    return []
  }
}
