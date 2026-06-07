import { useState, useCallback, useRef, useEffect } from "react"
import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer"

// Custom hook to extract and cache text content from PDF document page-by-page
export function usePdfText(pdfDocument: PDFDocumentProxy | null) {
  // Cache extracted page texts to avoid re-extracting during session
  const textCache = useRef<Record<number, string>>({})

  // Clear cache if document changes
  useEffect(() => {
    textCache.current = {}
  }, [pdfDocument])

  // Background indexer to extract text from all pages sequentially without blocking the UI thread
  useEffect(() => {
    if (!pdfDocument) return
    let active = true
    const totalPages = pdfDocument.numPages

    const indexPages = async () => {
      // Yield to let initial page render finish first
      await new Promise((r) => setTimeout(r, 1000))
      
      for (let i = 1; i <= totalPages; i++) {
        if (!active) break
        if (textCache.current[i] === undefined) {
          try {
            const page = await pdfDocument.getPage(i)
            const textContent = await page.getTextContent()
            const pageText = textContent.items
              .map((item) => item.str || "")
              .join(" ")
              .trim()
            textCache.current[i] = pageText
          } catch (e) {
            // ignore loading error for this page and try next
          }
        }
        // Yield thread to keep UI responsive
        await new Promise((r) => setTimeout(r, 20))
      }
    }

    indexPages()
    return () => {
      active = false
    }
  }, [pdfDocument])

  // Search all indexed pages for matching query words
  const searchPages = useCallback(
    async (query: string): Promise<number[]> => {
      if (!pdfDocument) return []
      const cleanQuery = query.toLowerCase().trim()
      if (!cleanQuery) return []

      const words = cleanQuery.split(/\W+/).filter((w) => w.length > 3)
      if (words.length === 0) return []

      const matches: { page: number; score: number }[] = []
      const totalPages = pdfDocument.numPages

      for (let i = 1; i <= totalPages; i++) {
        let text = textCache.current[i]
        // If not yet indexed by background scanner, load it dynamically
        if (text === undefined) {
          try {
            const page = await pdfDocument.getPage(i)
            const textContent = await page.getTextContent()
            text = textContent.items
              .map((item) => item.str || "")
              .join(" ")
              .trim()
            textCache.current[i] = text
          } catch (e) {
            text = ""
          }
        }

        if (text) {
          const textLower = text.toLowerCase()
          let score = 0
          words.forEach((word) => {
            if (textLower.includes(word)) {
              score++
            }
          })
          if (score > 0) {
            matches.push({ page: i, score })
          }
        }
      }

      // Sort by score (number of matched keywords) descending
      matches.sort((a, b) => b.score - a.score)
      return matches.map((m) => m.page)
    },
    [pdfDocument]
  )

  // Extract text for a single page
  const extractPageText = useCallback(
    async (pageNumber: number): Promise<string> => {
      if (!pdfDocument) return ""
      if (pageNumber < 1 || pageNumber > pdfDocument.numPages) return ""

      // Return cached version if exists
      if (textCache.current[pageNumber] !== undefined) {
        return textCache.current[pageNumber]
      }

      try {
        const page = await pdfDocument.getPage(pageNumber)
        const textContent = await page.getTextContent()
        
        // Combine text items
        const pageText = textContent.items
          .map((item) => item.str || "")
          .join(" ")
          .trim()

        textCache.current[pageNumber] = pageText
        return pageText
      } catch (error) {
        console.error(`Failed to extract text for page ${pageNumber}:`, error)
        return ""
      }
    },
    [pdfDocument]
  )

  // Get text for a range of pages around current page (e.g. current, prev, next)
  const getContextText = useCallback(
    async (currentPage: number, range = 1): Promise<string> => {
      if (!pdfDocument) return ""
      
      const startPage = Math.max(1, currentPage - range)
      const endPage = Math.min(pdfDocument.numPages, currentPage + range)
      
      const pagesPromises: Promise<{ page: number; text: string }>[] = []
      for (let p = startPage; p <= endPage; p++) {
        pagesPromises.push(
          extractPageText(p).then((text) => ({ page: p, text }))
        )
      }

      const results = await Promise.all(pagesPromises)
      
      return results
        .map((r) => `[Page ${r.page}]\n${r.text}`)
        .join("\n\n")
    },
    [pdfDocument, extractPageText]
  )

  return {
    extractPageText,
    getContextText,
    searchPages,
  }
}
