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

        // 2. Determine missing pages
        const missingPages: number[] = []
        for (let p = 1; p <= totalPages; p++) {
          if (!cachedPageNumbers.has(p)) {
            missingPages.push(p)
          }
        }

        if (missingPages.length === 0) {
          setIsIndexing(false)
          return
        }

        // 3. Extract text in concurrent chunks of 10 pages to prevent OOM
        const extracted: { pageNumber: number; text: string }[] = []
        const CONCURRENCY_LIMIT = 10

        for (let i = 0; i < missingPages.length; i += CONCURRENCY_LIMIT) {
          if (!active) return
          const chunk = missingPages.slice(i, i + CONCURRENCY_LIMIT)
          
          const chunkResults = await Promise.all(
            chunk.map(async (pageNum) => {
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
                return { pageNumber: pageNum, text }
              } catch (err) {
                console.error(`Failed to read text for page ${pageNum}:`, err)
                return { pageNumber: pageNum, text: "" }
              }
            })
          )

          extracted.push(...chunkResults)
        }

        if (!active) return

        // 4. Batch extracted text into chunks of 20 pages for embedding
        const BATCH_SIZE = 20
        const batches: { pageNumber: number; text: string }[][] = []
        for (let i = 0; i < extracted.length; i += BATCH_SIZE) {
          batches.push(extracted.slice(i, i + BATCH_SIZE))
        }

        // 5. Send batches in parallel with a concurrency limit of 3 to avoid blasting the API keys
        const EMBED_CONCURRENCY_LIMIT = 3
        for (let i = 0; i < batches.length; i += EMBED_CONCURRENCY_LIMIT) {
          if (!active) return
          const chunk = batches.slice(i, i + EMBED_CONCURRENCY_LIMIT)

          await Promise.all(
            chunk.map(async (batch) => {
              try {
                // Filter out pages that have actual content to embed
                const pagesToEmbed = batch.filter((p) => p.text.length > 5)
                
                let vectors: number[][] = []
                if (pagesToEmbed.length > 0) {
                  const textsToEmbed = pagesToEmbed.map((p) => p.text)
                  vectors = await fetchGeminiEmbeddingsBatch(textsToEmbed)
                }

                if (!active) return

                let vectorIdx = 0
                const records = batch.map((p) => {
                  const hasVector = p.text.length > 5
                  const vector = hasVector ? vectors[vectorIdx++] : []
                  return {
                    documentId: documentFingerprint,
                    pageNumber: p.pageNumber,
                    text: p.text,
                    vector,
                  }
                })

                await db.vectorCache.bulkPut(records)
                
                if (active) {
                  setIndexedCount((prev) => Math.min(totalPages, prev + batch.length))
                }
              } catch (error) {
                console.error("Failed to process embedding batch:", error)
                if (active) {
                  setIndexedCount((prev) => Math.min(totalPages, prev + batch.length))
                }
              }
            })
          )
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
