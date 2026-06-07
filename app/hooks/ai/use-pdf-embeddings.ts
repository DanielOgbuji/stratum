import { useEffect, useCallback, useState } from "react"
import { db } from "~/lib/db"
import { fetchGeminiEmbedding, fetchGeminiEmbeddingsBatch, getGeminiApiKeys } from "~/lib/ai/gemini-client"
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
  const [indexedCount, setIndexedCount] = useState(0)
  const [totalCount, setTotalCount] = useState(0)

  // Start background indexing process
  useEffect(() => {
    if (!pdfDocument || !documentFingerprint) {
      setIndexedCount(0)
      setTotalCount(0)
      setIsIndexing(false)
      return
    }

    let active = true
    const totalPages = pdfDocument.numPages
    setTotalCount(totalPages)

    const indexEmbeddings = async () => {
      try {
        // 1. Initial count of cached pages
        const cachedPages = await db.vectorCache
          .where("documentId")
          .equals(documentFingerprint)
          .toArray()

        const cachedPageNumbers = new Set(cachedPages.map((p) => p.pageNumber))
        const initialCount = cachedPageNumbers.size
        setIndexedCount(initialCount)

        // If already fully indexed, do not turn on indexing state
        if (initialCount === totalPages) {
          setIsIndexing(false)
          return
        }

        setIsIndexing(true)

        // Yield to let initial page render finish first
        await new Promise((r) => setTimeout(r, 1500))
        if (!active) return

        let currentBatchPages: number[] = []
        let currentBatchTexts: string[] = []
        let currentBatchLength = 0

        // Dynamically scale delay based on number of keys to safely distribute TPM load
        const apiKeys = getGeminiApiKeys()
        const delayMs = Math.max(1200, 6000 / (apiKeys.length || 1))

        const flushBatch = async () => {
          if (currentBatchPages.length === 0) return

          try {
            // Filter out pages that actually have content to embed
            const pagesToEmbedIndices = currentBatchTexts
              .map((text, idx) => (text.length > 5 ? idx : -1))
              .filter((idx) => idx !== -1)

            let vectors: number[][] = []
            if (pagesToEmbedIndices.length > 0) {
              const textsToEmbed = pagesToEmbedIndices.map((idx) => currentBatchTexts[idx])
              vectors = await fetchGeminiEmbeddingsBatch(textsToEmbed)
            }

            if (!active) return

            // Map embeddings back to pages
            let vectorIdx = 0
            const records = currentBatchPages.map((pageNum, idx) => {
              const text = currentBatchTexts[idx]
              const hasVector = text.length > 5
              const vector = hasVector ? vectors[vectorIdx++] : [] // empty array for short pages to mark them as cached
              return {
                documentId: documentFingerprint,
                pageNumber: pageNum,
                text,
                vector,
              }
            })

            // Save using bulkPut to cleanly resolve conflicts
            await db.vectorCache.bulkPut(records)

            setIndexedCount((prev) => prev + currentBatchPages.length)
          } catch (error) {
            console.error("Failed to process embedding batch:", error)
            // Increment progress to prevent loop blocking on persistent errors
            setIndexedCount((prev) => prev + currentBatchPages.length)
          }

          // Reset batch
          currentBatchPages = []
          currentBatchTexts = []
          currentBatchLength = 0

          // Delay between API batches to respect TPM
          if (active) {
            await new Promise((r) => setTimeout(r, delayMs))
          }
        }

        for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
          if (!active) break

          if (cachedPageNumbers.has(pageNum)) {
            continue
          }

          try {
            const page = await pdfDocument.getPage(pageNum)
            const textContent = await page.getTextContent()
            const text = textContent.items
              .map((item) => {
                const textItem = item as { str?: string }
                return textItem.str || ""
              })
              .join(" ")
              .trim()

            currentBatchPages.push(pageNum)
            currentBatchTexts.push(text)
            currentBatchLength += text.length

            // Flush if smaller, safer limits reached to avoid exceeding 30K TPM
            if (currentBatchPages.length >= 5 || currentBatchLength >= 10000) {
              await flushBatch()
            }
          } catch (error) {
            console.error(`Failed to read text for page ${pageNum}:`, error)
            setIndexedCount((prev) => prev + 1)
          }
        }

        // Flush remaining
        if (active && currentBatchPages.length > 0) {
          await flushBatch()
        }

        if (active) {
          setIsIndexing(false)
          setIndexedCount(totalPages)
        }
      } catch (e) {
        console.error("indexEmbeddings outer catch error:", e)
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

        const scored = allPages
          .filter((page) => page.vector && page.vector.length > 0) // Skip pages with empty vectors
          .map((page) => ({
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
    indexedCount,
    totalCount,
    searchVectors,
  }
}
