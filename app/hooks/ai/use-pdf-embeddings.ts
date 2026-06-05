import { useEffect, useCallback, useState } from "react"
import { db } from "~/lib/db"
import { fetchGeminiEmbedding } from "~/lib/ai/gemini-client"
import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer"

function cosineSimilarity(vecA: number[], vecB: number[]): number {
  let dotProduct = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i]
    normA += vecA[i] * vecA[i]
    normB += vecB[i] * vecB[i]
  }
  if (normA === 0 || normB === 0) return 0
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB))
}

export function usePdfEmbeddings(
  pdfDocument: PDFDocumentProxy | null,
  documentFingerprint: string | null
) {
  const [isIndexing, setIsIndexing] = useState(false)

  // Start background indexing process
  useEffect(() => {
    if (!pdfDocument || !documentFingerprint) return

    let active = true
    setIsIndexing(true)

    const indexEmbeddings = async () => {
      // Small yield to let initial page render finish first
      await new Promise((r) => setTimeout(r, 1500))

      const totalPages = pdfDocument.numPages
      for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
        if (!active) break

        try {
          // Check if already cached
          const cached = await db.vectorCache
            .where("[documentId+pageNumber]")
            .equals([documentFingerprint, pageNum])
            .first()

          if (!cached) {
            // Extract page text
            const page = await pdfDocument.getPage(pageNum)
            const textContent = await page.getTextContent()
            const text = textContent.items
              .map((item) => {
                const textItem = item as { str?: string }
                return textItem.str || ""
              })
              .join(" ")
              .trim()

            if (text.length > 5) {
              const vector = await fetchGeminiEmbedding(text)
              await db.vectorCache.add({
                documentId: documentFingerprint,
                pageNumber: pageNum,
                text,
                vector,
              })
              // Rate limit delay (500ms) to prevent quota exhaustion
              await new Promise((r) => setTimeout(r, 500))
            }
          }
        } catch (error) {
          console.error(
            `Failed to index embeddings for page ${pageNum}:`,
            error
          )
        }
      }

      if (active) {
        setIsIndexing(false)
      }
    }

    indexEmbeddings()

    return () => {
      active = false
    }
  }, [pdfDocument, documentFingerprint])

  // Semantic vector search
  const searchVectors = useCallback(
    async (query: string, limit = 5): Promise<number[]> => {
      if (!documentFingerprint || !query.trim()) return []

      try {
        const queryVector = await fetchGeminiEmbedding(query)
        const allPages = await db.vectorCache
          .where("documentId")
          .equals(documentFingerprint)
          .toArray()

        if (allPages.length === 0) return []

        const scored = allPages.map((page) => ({
          pageNumber: page.pageNumber,
          score: cosineSimilarity(queryVector, page.vector),
        }))

        // Sort descending by similarity score
        scored.sort((a, b) => b.score - a.score)

        return scored
          .filter((item) => item.score > 0.3) // Filter out low matches
          .slice(0, limit)
          .map((item) => item.pageNumber)
      } catch (error) {
        console.error("Vector search failed:", error)
        return []
      }
    },
    [documentFingerprint]
  )

  return {
    isIndexing,
    searchVectors,
  }
}
