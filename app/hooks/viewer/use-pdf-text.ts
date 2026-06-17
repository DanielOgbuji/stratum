import { useCallback, useRef, useEffect } from "react"
import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer"
import MiniSearch from "minisearch"
import { removeStopwords } from "stopword"

export function usePdfText(
  pdfDocument: PDFDocumentProxy | null,
  searchDocument?: (query: string, signal?: AbortSignal) => Promise<{ page: number; hits: number }[]>
) {
  const textCache = useRef<Record<number, string>>({})
  const miniSearchRef = useRef<MiniSearch | null>(null)
  const indexedPageSet = useRef<Set<number>>(new Set())

  useEffect(() => {
    textCache.current = {}
    miniSearchRef.current = null
    indexedPageSet.current = new Set()
  }, [pdfDocument])

  const extractPageTextInternal = useCallback(
    async (pageNumber: number): Promise<string> => {
      if (!pdfDocument) return ""
      if (textCache.current[pageNumber] !== undefined) return textCache.current[pageNumber]
      try {
        console.log(`[usePdfText] extractPageTextInternal: Fetching page ${pageNumber} from PDF.js...`)
        const page = await pdfDocument.getPage(pageNumber)
        const textContent = await page.getTextContent()
        const text = textContent.items.map((item) => item.str || "").join(" ").trim()
        textCache.current[pageNumber] = text
        return text
      } catch (err) {
        console.error(`[usePdfText] extractPageTextInternal: Failed to extract page ${pageNumber}`, err)
        return ""
      }
    },
    [pdfDocument]
  )

  // Parallel sharded indexing — builds MiniSearch from all pages in one pass
  const ensureSearchIndex = useCallback(async () => {
    if (!pdfDocument) return

    const totalPages = pdfDocument.numPages
    if (indexedPageSet.current.size >= totalPages) return

    if (!miniSearchRef.current) {
      miniSearchRef.current = new MiniSearch({
        fields: ["text"],
        storeFields: ["pageNumber"],
        idField: "id",
      })
    }

    const missingPages: number[] = []
    for (let i = 1; i <= totalPages; i++) {
      if (!indexedPageSet.current.has(i)) {
        missingPages.push(i)
      }
    }

    if (missingPages.length === 0) return

    console.log(`[usePdfText] Sharded indexing: ${missingPages.length} pages across 10 shards`)

    // Distribute pages round-robin across N shards for uniform coverage
    const N_SHARDS = 10
    const shards: number[][] = Array.from({ length: N_SHARDS }, () => [])
    for (let i = 0; i < missingPages.length; i++) {
      shards[i % N_SHARDS].push(missingPages[i])
    }

    // Each shard extracts text concurrently, buffers results
    const BATCH_SIZE = 10
    const shardResults = await Promise.all(
      shards.map(async (pages) => {
        const docs: { id: number; pageNumber: number; text: string }[] = []
        for (let i = 0; i < pages.length; i += BATCH_SIZE) {
          const batch = pages.slice(i, i + BATCH_SIZE)
          const results = await Promise.all(
            batch.map(async (p) => {
              const text = textCache.current[p] ?? await extractPageTextInternal(p)
              return { id: p, pageNumber: p, text }
            })
          )
          docs.push(...results)
        }
        return docs
      })
    )

    // Commit to MiniSearch serially (its addAll is synchronous — would race on concurrent writes)
    for (const docs of shardResults) {
      const valid = docs.filter((d) => d.text.length > 0)
      if (valid.length > 0) {
        miniSearchRef.current!.addAll(valid)
        valid.forEach((d) => indexedPageSet.current.add(d.id as number))
      }
    }

    console.log(`[usePdfText] Sharded indexing completed. Total indexed: ${indexedPageSet.current.size} / ${totalPages}`)
  }, [pdfDocument, extractPageTextInternal])

  const indexPages = useCallback(
    async (pages: number[]) => {
      if (!pdfDocument) return

      if (!miniSearchRef.current) {
        miniSearchRef.current = new MiniSearch({
          fields: ["text"],
          storeFields: ["pageNumber"],
          idField: "id",
        })
      }

      const totalPages = pdfDocument.numPages
      const missingPages = pages.filter(
        (p) => p >= 1 && p <= totalPages && !indexedPageSet.current.has(p)
      )

      if (missingPages.length === 0) return

      console.log(`[usePdfText] Indexing pages on demand: [${missingPages.join(", ")}]`)

      const docs = await Promise.all(
        missingPages.map(async (p) => {
          const text = textCache.current[p] ?? (await extractPageTextInternal(p))
          return { id: p, pageNumber: p, text }
        })
      )

      const valid = docs.filter((d) => d.text.length > 0)
      if (valid.length > 0) {
        miniSearchRef.current.addAll(valid)
        valid.forEach((d) => indexedPageSet.current.add(d.id as number))
      }
    },
    [pdfDocument, extractPageTextInternal]
  )

  const searchPages = useCallback(
    async (query: string, signal?: AbortSignal, allowedPages?: number[]): Promise<{ page: number; score: number }[]> => {
      if (!pdfDocument) return []
      const cleanQuery = query.trim()
      if (!cleanQuery) return []
      console.log(`[usePdfText] searchPages: Executing search for query: "${cleanQuery}"`)

      if (searchDocument) {
        try {
          const rawWords = cleanQuery.toLowerCase().replace(/[?,.:;!]/g, "").split(/\s+/).filter(Boolean)
          const keywords = removeStopwords(rawWords).filter((w) => w.length >= 3)
          console.log(`[usePdfText] Search terms:`, keywords)

          // 2. Derive prefix/stem search terms for the candidate match scan
          const candidateSearchTerms = keywords.map((word) => {
            if (word.length >= 6) {
              return word.slice(0, Math.max(4, Math.floor(word.length * 0.6)))
            }
            return word
          })

          // 3. Scan the document for matched pages using the fast legacy search
          const searchPromises = candidateSearchTerms.map((term) =>
            searchDocument(term, signal).catch(() => [])
          )
          const results = await Promise.all(searchPromises)

          const pageHitsMap = new Map<number, number>()
          for (const hitList of results) {
            for (const hit of hitList) {
              pageHitsMap.set(hit.page, (pageHitsMap.get(hit.page) || 0) + hit.hits)
            }
          }

          // 4. Sort candidates by hit count and take the top 15 pages to keep search fast
          let sortedCandidates = Array.from(pageHitsMap.entries())
            .sort((a, b) => b[1] - a[1])
            .map(([page]) => page)

          if (allowedPages) {
            sortedCandidates = sortedCandidates.filter((p) => allowedPages.includes(p))
          }
          sortedCandidates = sortedCandidates.slice(0, 15)

          console.log(`[usePdfText] Candidate pages found: [${sortedCandidates.join(", ")}]`)

          if (sortedCandidates.length > 0) {
            // 5. Index only these candidate pages into MiniSearch on the fly
            await indexPages(sortedCandidates)
          }
        } catch (err) {
          console.error(`[usePdfText] On-demand search failed, falling back to full index`, err)
          await ensureSearchIndex()
        }
      } else {
        // Fallback: index the entire document if searchDocument is not passed
        await ensureSearchIndex()
      }

      const mini = miniSearchRef.current
      if (!mini) return []

      const results = mini.search(cleanQuery, {
        combineWith: "OR",
        prefix: true,
        bm25: { b: 0.3, k: 1.2, d: 0.5 },
      })
      console.log(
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
