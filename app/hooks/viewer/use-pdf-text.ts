import { useCallback, useRef, useEffect } from "react"
import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer"
import MiniSearch from "minisearch"
import {
  extractSearchKeywords,
  deriveCandidateTerms,
  collectPageHits,
  sortAndFilterCandidates,
} from "~/lib/pdf-search-utils"

interface PageDoc { id: number; pageNumber: number; text: string }

function createSearchIndex() {
  return new MiniSearch<PageDoc>({
    fields: ["text"],
    storeFields: ["pageNumber"],
    idField: "id",
  })
}

async function extractShardedText(
  pages: number[],
  extractFn: (pageNumber: number) => Promise<string>,
): Promise<PageDoc[]> {
  const N_SHARDS = 10
  const BATCH_SIZE = 10
  const shards: number[][] = Array.from({ length: N_SHARDS }, () => [])
  for (const [i, page] of pages.entries()) {
    shards[i % N_SHARDS].push(page)
  }
  const shardResults = await Promise.all(
    shards.map(async (shard) => {
      const docs: PageDoc[] = []
      for (let i = 0; i < shard.length; i += BATCH_SIZE) {
        const batch = shard.slice(i, i + BATCH_SIZE)
        const results = await Promise.all(
          batch.map(async (p) => {
            const text = await extractFn(p)
            return { id: p, pageNumber: p, text }
          })
        )
        docs.push(...results)
      }
      return docs
    })
  )
  return shardResults.flat()
}

export function usePdfText(
  pdfDocument: PDFDocumentProxy | null,
  searchDocument?: (query: string, signal?: AbortSignal) => Promise<{ page: number; hits: number }[]>
) {
  const textCacheRef = useRef<Record<number, string>>({})
  const miniSearchRef = useRef<MiniSearch | null>(null)
  const indexedPageSetRef = useRef<Set<number>>(new Set())

  useEffect(() => {
    textCacheRef.current = {}
    miniSearchRef.current = null
    indexedPageSetRef.current = new Set()
  }, [pdfDocument])

  const extractPageTextInternal = useCallback(
    async (pageNumber: number): Promise<string> => {
      if (!pdfDocument) return ""
      if (textCacheRef.current[pageNumber] !== undefined) return textCacheRef.current[pageNumber]
      try {
        console.debug(`[usePdfText] extractPageTextInternal: Fetching page ${pageNumber} from PDF.js...`)
        const page = await pdfDocument.getPage(pageNumber)
        const textContent = await page.getTextContent()
        const text = textContent.items.map((item) => item.str ?? "").join(" ").trim()
        textCacheRef.current[pageNumber] = text
        return text
      } catch (error) {
        console.error(`[usePdfText] extractPageTextInternal: Failed to extract page ${pageNumber}`, error)
        return ""
      }
    },
    [pdfDocument]
  )

  // Parallel sharded indexing — builds MiniSearch from all pages in one pass
  const ensureSearchIndex = useCallback(async () => {
    if (!pdfDocument) return

    const totalPages = pdfDocument.numPages
    if (indexedPageSetRef.current.size >= totalPages) return

    miniSearchRef.current ??= createSearchIndex()

    const missingPages: number[] = []
    for (let i = 1; i <= totalPages; i++) {
      if (!indexedPageSetRef.current.has(i)) {
        missingPages.push(i)
      }
    }

    if (missingPages.length === 0) return

    const allDocs = await extractShardedText(missingPages, extractPageTextInternal)
    const valid = allDocs.filter((d) => d.text.length > 0)
    if (valid.length > 0) {
      miniSearchRef.current.addAll(valid)
      for (const d of valid) indexedPageSetRef.current.add(d.id)
    }
  }, [pdfDocument, extractPageTextInternal])

  const indexPages = useCallback(
    async (pages: number[]) => {
      if (!pdfDocument) return

      miniSearchRef.current ??= createSearchIndex()

      const totalPages = pdfDocument.numPages
      const missingPages = pages.filter(
        (p) => p >= 1 && p <= totalPages && !indexedPageSetRef.current.has(p)
      )

      if (missingPages.length === 0) return

      console.debug(`[usePdfText] Indexing pages on demand: [${missingPages.join(", ")}]`)

      const docs = await Promise.all(
        missingPages.map(async (p) => {
          const text = textCacheRef.current[p] ?? (await extractPageTextInternal(p))
          return { id: p, pageNumber: p, text }
        })
      )

      const valid = docs.filter((d) => d.text.length > 0)
      if (valid.length > 0) {
        miniSearchRef.current.addAll(valid)
        for (const d of valid) indexedPageSetRef.current.add(d.id)
      }
    },
    [pdfDocument, extractPageTextInternal]
  )

  const searchPages = useCallback(
    async (query: string, signal?: AbortSignal, allowedPages?: number[]): Promise<{ page: number; score: number }[]> => {
      if (!pdfDocument) return []
      const cleanQuery = query.trim()
      if (!cleanQuery) return []
      console.debug(`[usePdfText] searchPages: Executing search for query: "${cleanQuery}"`)

      if (searchDocument) {
        try {
          const keywords = extractSearchKeywords(cleanQuery)
          console.debug(`[usePdfText] Search terms:`, keywords)

          const candidateSearchTerms = deriveCandidateTerms(keywords)

          const pageHitsMap = await collectPageHits(candidateSearchTerms, searchDocument, signal)
          const sortedCandidates = sortAndFilterCandidates(pageHitsMap, allowedPages)

          console.debug(`[usePdfText] Candidate pages found: [${sortedCandidates.join(", ")}]`)

          if (sortedCandidates.length > 0) {
            await indexPages(sortedCandidates)
          }
        } catch (error) {
          console.error(`[usePdfText] On-demand search failed, falling back to full index`, error)
          await ensureSearchIndex()
        }
      } else {
        await ensureSearchIndex()
      }

      const mini = miniSearchRef.current
      if (!mini) return []

      const results = mini.search(cleanQuery, {
        combineWith: "OR",
        prefix: true,
        bm25: { b: 0.3, k: 1.2, d: 0.5 },
      })
      console.debug(
        `[usePdfText] searchPages: Search completed. Found ${results.length} matches.`,
        results.map((r) => `Page ${r.id} (score: ${r.score.toFixed(2)})`)
      )

      return results.map((r) => ({ page: Number(r.id), score: r.score }))
    },
    [pdfDocument, searchDocument, ensureSearchIndex, indexPages]
  )

  const extractPageText = useCallback(
    async (pageNumber: number): Promise<string> => {
      if (!pdfDocument) return ""
      if (pageNumber < 1 || pageNumber > pdfDocument.numPages) return ""
      return extractPageTextInternal(pageNumber)
    },
    [pdfDocument, extractPageTextInternal]
  )

  const getContextText = useCallback(
    async (currentPage: number, range = 1): Promise<string> => {
      if (!pdfDocument) return ""
      const startPage = Math.max(1, currentPage - range)
      const endPage = Math.min(pdfDocument.numPages, currentPage + range)
      const results = await Promise.all(
        Array.from({ length: endPage - startPage + 1 }, (_, i) =>
          extractPageText(startPage + i).then((text) => ({ page: startPage + i, text }))
        )
      )
      return results.map((r) => `[Page ${r.page}]\n${r.text}`).join("\n\n")
    },
    [pdfDocument, extractPageText]
  )

  return {
    extractPageText,
    getContextText,
    searchPages,
  }
}
