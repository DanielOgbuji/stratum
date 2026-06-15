import { useCallback, useEffect, useRef, useState } from "react"
import { db, evictStaleData } from "~/lib/db"
import { fetchGeminiEmbedding, fetchGeminiEmbeddingsBatch } from "~/lib/ai/gemini-client"
import { getPageText } from "~/lib/pdf-utils"
import { cosineSimilarity } from "~/lib/math"
import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer"

export function usePdfEmbeddings(
  pdfDocument: PDFDocumentProxy | null,
  documentFingerprint: string | null
) {
  const [indexedCount, setIndexedCount] = useState(0)
  const [totalCount, setTotalCount] = useState(0)
  const mountedRef = useRef(true)

  // Count existing vectors on mount / document change
  useEffect(() => {
    if (!pdfDocument || !documentFingerprint) {
      setIndexedCount(0)
      setTotalCount(0)
      return
    }

    const totalPages = pdfDocument.numPages
    setTotalCount(totalPages)

    db.vectorCache
      .where("documentId")
      .equals(documentFingerprint)
      .toArray()
      .then((cached) => {
        if (mountedRef.current) {
          setIndexedCount(new Set(cached.map((p) => p.pageNumber)).size)
        }
      })

    return () => {
      mountedRef.current = false
    }
  }, [pdfDocument, documentFingerprint])

  // Ensure specific pages are embedded (extract text → batch embed → store)
  const ensureEmbeddings = useCallback(
    async (pageNumbers: number[]): Promise<void> => {
      if (!pdfDocument || !documentFingerprint || pageNumbers.length === 0) return

      const cachedPages = await db.vectorCache
        .where("documentId")
        .equals(documentFingerprint)
        .toArray()
      const cachedNumbers = new Set(cachedPages.map((p) => p.pageNumber))

      const missing = pageNumbers.filter((p) => !cachedNumbers.has(p))
      if (missing.length === 0) return

      const CONCURRENCY_LIMIT = 10
      const extracted: { pageNumber: number; text: string }[] = []

      for (let i = 0; i < missing.length; i += CONCURRENCY_LIMIT) {
        const chunk = missing.slice(i, i + CONCURRENCY_LIMIT)
        const chunkResults = await Promise.all(
          chunk.map(async (pageNum) => {
            try {
              const text = await getPageText(pdfDocument, pageNum)
              return { pageNumber: pageNum, text }
            } catch {
              return { pageNumber: pageNum, text: "" }
            }
          })
        )
        extracted.push(...chunkResults)
      }

      const BATCH_SIZE = 20
      for (let i = 0; i < extracted.length; i += BATCH_SIZE) {
        const batch = extracted.slice(i, i + BATCH_SIZE)
        try {
          const pagesToEmbed = batch.filter((p) => p.text.length > 5)
          let vectors: number[][] = []
          if (pagesToEmbed.length > 0) {
            vectors = await fetchGeminiEmbeddingsBatch(pagesToEmbed.map((p) => p.text))
          }
          let vectorIdx = 0
          const now = Date.now()
          const records = batch.map((p) => {
            const hasVector = p.text.length > 5
            return {
              documentId: documentFingerprint,
              pageNumber: p.pageNumber,
              text: p.text,
              vector: hasVector ? (vectors[vectorIdx++] ?? []) : [],
              updatedAt: now,
            }
          })
          await db.vectorCache.bulkPut(records)
        } catch (error) {
          console.error("Failed to process embedding batch:", error)
        }
      }

      evictStaleData()
      const finalCached = await db.vectorCache
        .where("documentId")
        .equals(documentFingerprint)
        .toArray()
      if (mountedRef.current) {
        setIndexedCount(new Set(finalCached.map((p) => p.pageNumber)).size)
      }
    },
    [pdfDocument, documentFingerprint]
  )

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

        const scored = allPages
          .filter((page) => page.vector && page.vector.length > 0)
          .map((page) => ({
            pageNumber: page.pageNumber,
            score: cosineSimilarity(queryVector, page.vector),
          }))

        scored.sort((a, b) => b.score - a.score)

        return scored
          .filter((item) => item.score > 0.3)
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
    indexedCount,
    totalCount,
    searchVectors,
    ensureEmbeddings,
  }
}
