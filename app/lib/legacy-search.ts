export interface LegacySearchResult {
  page: number
  hits: number
}

export async function legacySearchDocument(
  provider: unknown,
  query: string,
  signal?: AbortSignal
): Promise<LegacySearchResult[]> {
  const p = provider as Record<string, unknown>
  if (!query || query.length < 3) return []

  const totalPages =
    (p.pageCount as number) ||
    ((p.app as Record<string, unknown>)?.pageCount as number) ||
    0
  if (totalPages === 0) return []

  const rawSearchPage = p.searchPage
  if (typeof rawSearchPage !== "function") return []
  const searchPage = (rawSearchPage as (...args: unknown[]) => unknown).bind(p) as (n: number) => Promise<string>

  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const regex = new RegExp(escaped, "gi")
  const results: LegacySearchResult[] = []

  const BATCH_SIZE = 25
  for (let start = 1; start <= totalPages; start += BATCH_SIZE) {
    if (signal?.aborted) return results

    const end = Math.min(start + BATCH_SIZE - 1, totalPages)
    const batchPages: number[] = []
    for (let i = start; i <= end; i++) batchPages.push(i)

    const texts = await Promise.all(
      batchPages.map(async (pNum) => {
        try {
          return await searchPage(pNum)
        } catch {
          return ""
        }
      })
    )

    if (signal?.aborted) return results

    for (let i = 0; i < texts.length; i++) {
      const text = texts[i]
      if (!text) continue

      const matches = text.match(regex)
      const hitCount = matches?.length ?? 0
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
