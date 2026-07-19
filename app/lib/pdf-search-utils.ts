import { removeStopwords } from "stopword"

export function extractSearchKeywords(cleanQuery: string): string[] {
  const rawWords = cleanQuery.toLowerCase().replaceAll(/[?,.:;!]/g, "").split(/\s+/).filter(Boolean)
  return removeStopwords(rawWords).filter((w) => w.length >= 3)
}

export function deriveCandidateTerms(keywords: string[]): string[] {
  return keywords.map((word) => {
    if (word.length >= 6) {
      return word.slice(0, Math.max(4, Math.floor(word.length * 0.6)))
    }
    return word
  })
}

export async function collectPageHits(
  candidateTerms: string[],
  searchDocument: (query: string, signal?: AbortSignal) => Promise<{ page: number; hits: number }[]>,
  signal?: AbortSignal
): Promise<Map<number, number>> {
  const searchPromises = candidateTerms.map((term) =>
    searchDocument(term, signal).catch(() => [])
  )
  const results = await Promise.all(searchPromises)

  const pageHitsMap = new Map<number, number>()
  for (const hitList of results) {
    for (const hit of hitList) {
      pageHitsMap.set(hit.page, (pageHitsMap.get(hit.page) ?? 0) + hit.hits)
    }
  }
  return pageHitsMap
}

export function sortAndFilterCandidates(
  pageHitsMap: Map<number, number>,
  allowedPages?: number[]
): number[] {
  let sorted = Array.from(pageHitsMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([page]) => page)

  if (allowedPages) {
    sorted = sorted.filter((p) => allowedPages.includes(p))
  }
  return sorted.slice(0, 15)
}
