
import { type RefObject, useCallback } from "react"
import {
  legacySearchDocument,
  clearEngineSearch,
} from "~/lib/legacy-search"

export function useSearchOperations({
  appRef,
}: {
  appRef: RefObject<any>
}) {
  const searchDocument = useCallback(
    (query: string) => {
      const provider = appRef.current?.provider
      if (!provider || typeof provider.search !== "function") return
      provider.search(query)
    },
    [appRef]
  )

  const aiSearchDocument = useCallback(
    async (query: string, signal?: AbortSignal) => {
      const provider = appRef.current?.provider
      if (!provider) return []
      return legacySearchDocument(provider, query, signal)
    },
    [appRef]
  )

  const clearSearch = useCallback(() => {
    const provider = appRef.current?.provider
    if (!provider) return
    if (typeof provider.search === "function") {
      provider.search("")
    }
    clearEngineSearch(provider)
  }, [appRef])

  const navigateSearch = useCallback((direction: "next" | "prev") => {
    const provider = appRef.current?.provider
    if (!provider?.searchHits) return

    const totalPages = provider.pageCount ?? 0
    const activeApp = appRef.current
    if (!activeApp) return
    const currentPage = activeApp.currentPageNumber ?? 1

    const matchedPages: number[] = []
    for (let p = 1; p <= totalPages; p++) {
      const hits = provider.searchHits[p]
      if (hits && hits.length > 0) {
        matchedPages.push(p)
      }
    }

    if (matchedPages.length === 0) return

    let targetPage: number
    if (direction === "next") {
      const next = matchedPages.find((p) => p > currentPage)
      targetPage = next ?? matchedPages[0]
    } else {
      const prev = [...matchedPages].reverse().find((p) => p < currentPage)
      targetPage = prev ?? matchedPages[matchedPages.length - 1]
    }

    activeApp.gotoPage?.(targetPage)
  }, [appRef])

  return { searchDocument, aiSearchDocument, clearSearch, navigateSearch }
}
