import { useCallback, useState } from "react"

export interface HighlightResult {
  snippet: string // HTML snippet with matching text wrapped in <mark> tags
  pageNumber: number
  matched: boolean
}

export function useDocumentHighlighter() {
  const [activeHighlight, setActiveHighlight] = useState<string | null>(null)

  // Search a query in page text and return a highlighted snippet
  const highlightText = useCallback((text: string, query: string, pageNumber: number): HighlightResult => {
    if (!text || !query) {
      return { snippet: "", pageNumber, matched: false }
    }

    const cleanQuery = query.trim().replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")
    const regex = new RegExp(`(${cleanQuery})`, "gi")
    
    // Find matching sentence or passage
    const sentences = text.split(/[.!?]+\s+/)
    const matchingSentence = sentences.find((s) => regex.test(s))

    if (matchingSentence) {
      const highlightedSnippet = matchingSentence.replace(
        regex,
        `<mark class="bg-yellow-500/30 text-yellow-200 border-b-2 border-yellow-500 px-0.5 rounded-none font-semibold">$1</mark>`
      )
      
      setActiveHighlight(query)
      return {
        snippet: highlightedSnippet + "...",
        pageNumber,
        matched: true,
      }
    }

    return { snippet: "", pageNumber, matched: false }
  }, [])

  const clearHighlight = useCallback(() => {
    setActiveHighlight(null)
  }, [])

  return {
    activeHighlight,
    highlightText,
    clearHighlight,
  }
}
