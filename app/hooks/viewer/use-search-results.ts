import { useState, useEffect, type RefObject } from "react"
import { findSectionForPage } from "~/lib/pdf-outline"
import type { ResolvedOutlineItem } from "~/hooks/viewer/engine/types"

export interface SearchPageResult {
  page: number
  hitCount: number
  section: string | null
}

export function useSearchResults({
  appRef,
  isSearching,
  searchGeneration,
  outline,
}: Readonly<{
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  appRef: RefObject<any>
  isSearching: boolean
  searchGeneration: number
  outline: ResolvedOutlineItem[] | null
}>) {
  const [results, setResults] = useState<SearchPageResult[]>([])

  useEffect(() => {
    if (isSearching) {
      setResults([])
      return
    }

    if (searchGeneration === 0) return

    /* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */
    const provider = appRef.current?.provider
    if (!provider?.searchHits) {
      setResults([])
      return
    }

    const totalPages = provider.pageCount ?? 0
    const items: SearchPageResult[] = []
    for (let p = 1; p <= totalPages; p++) {
      const hits = provider.searchHits[p]
      if (hits && hits.length > 0) {
        items.push({
          page: p,
          hitCount: hits.length,
          section: findSectionForPage(outline, p),
        })
      }
    }
    setResults(items)
    /* eslint-enable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */
  }, [appRef, isSearching, searchGeneration, outline])

  return results
}
