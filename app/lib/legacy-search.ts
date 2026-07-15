export interface LegacySearchResult {
  page: number
  hits: number
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function resolveSearchPageFn(provider: Record<string, unknown>): ((n: number) => Promise<string>) | null {
  const rawSearchPage = provider.searchPage
  if (typeof rawSearchPage !== "function") return null
  return (rawSearchPage as (...args: unknown[]) => unknown).bind(provider) as (n: number) => Promise<string>
}

function resolveTotalPages(provider: Record<string, unknown>): number {
  return (
    (provider.pageCount as number) ||
    ((provider.app as Record<string, unknown>)?.pageCount as number) ||
    0
  )
}

async function fetchBatchPages(
  batchPages: number[],
  searchPage: (n: number) => Promise<string>,
  signal?: AbortSignal
): Promise<string[]> {
  return Promise.all(
    batchPages.map(async (pNum) => {
      try {
        if (signal?.aborted) return ""
        return await searchPage(pNum)
      } catch {
        return ""
      }
    })
  )
}

function countHitsInText(text: string, regex: RegExp): number {
  if (!text) return 0
  const matches = text.match(regex)
  return matches?.length ?? 0
}

export async function legacySearchDocument(
  provider: unknown,
  query: string,
  signal?: AbortSignal
): Promise<LegacySearchResult[]> {
  const p = provider as Record<string, unknown>
  if (!query || query.length < 3) return []

  const totalPages = resolveTotalPages(p)
  if (totalPages === 0) return []

  const searchPage = resolveSearchPageFn(p)
  if (!searchPage) return []

  const regex = new RegExp(escapeRegex(query), "gi")
  const results: LegacySearchResult[] = []

  const BATCH_SIZE = 25
  for (let start = 1; start <= totalPages; start += BATCH_SIZE) {
    if (signal?.aborted) return results

    const end = Math.min(start + BATCH_SIZE - 1, totalPages)
    const batchPages: number[] = []
    for (let i = start; i <= end; i++) batchPages.push(i)

    const texts = await fetchBatchPages(batchPages, searchPage, signal)

    if (signal?.aborted) return results

    for (const [i, text] of texts.entries()) {
      const hitCount = countHitsInText(text, regex)
      if (hitCount > 0) {
        results.push({ page: start + i, hits: hitCount })
      }
    }
  }

  return results.sort((a, b) => b.hits - a.hits)
}

export function clearEngineSearch(provider: unknown): void {
  const p = provider as Record<string, unknown>
  if (!p) return
  p.searchHits = []
  ;(p as Record<string, unknown>).searchHitItemsCache = []
  p.totalHits = 0
  p.textSearch = ""
}
