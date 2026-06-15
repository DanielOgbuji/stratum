import {
  normalizePagesToFetch,
  parsePinnedPageMentions,
  filterOutlineTree,
} from "./quester-prompts"
import { renderPageToPng } from "~/lib/pdf-render"
import type { ResolvedOutlineItem } from "~/types/engine"

export interface GatherContextParams {
  text: string
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  pinnedPages: number[]
  activeVisualPages: number[]
  searchVectors: (text: string) => Promise<number[]>
  ensureEmbeddings: (pages: number[]) => Promise<void>
  extractPageText: (page: number) => Promise<string | null>
  searchPages: (text: string) => Promise<number[]>
  pdfDocument: any
}

export async function gatherChatContext({
  text,
  currentPage,
  pageCount,
  outline,
  pinnedPages,
  activeVisualPages,
  searchVectors,
  ensureEmbeddings,
  extractPageText,
  searchPages,
  pdfDocument,
}: GatherContextParams) {
  const typedPinnedPages = parsePinnedPageMentions(text, pageCount)
  const mergedPinnedPages = Array.from(new Set([...pinnedPages, ...typedPinnedPages]))

  // 1. Run keyword search first (local, instant) to find candidate pages for embedding
  const keywordPages = await searchPages(text)

  // 2. On-demand embed the keyword-matched pages (and pinned pages) for semantic search.
  //    Only pages lacking cached vectors trigger API calls; the rest reuse existing data.
  await ensureEmbeddings([...new Set([...keywordPages, ...mergedPinnedPages])])

  // 3. Run semantic search — now covers keyword-matched pages plus any previously cached vectors.
  //    Gracefully degrades to keyword-only search if embedding API quota is exhausted.
  let semanticPages: number[] = []
  try {
    semanticPages = await searchVectors(text)
  } catch {
    console.warn("Semantic search failed (likely quota exhausted), falling back to keyword-only search")
  }

  const filteredOutline = filterOutlineTree(outline, semanticPages)

  // 3. Deterministic page selection (replaces previous LLM planner call)
  const pagesToFetch: number[] = []
  const addPage = (p: number) => {
    if (p >= 1 && p <= pageCount && !pagesToFetch.includes(p)) pagesToFetch.push(p)
  }
  // Track which pages are high-priority (exact matches get full text)
  const relevantPages = new Set<number>()
  mergedPinnedPages.forEach((p) => relevantPages.add(p))
  keywordPages.forEach((p) => relevantPages.add(p))
  semanticPages.forEach((p) => relevantPages.add(p))

  // Priority order: pinned > keyword matches > semantic matches > adjacent context
  mergedPinnedPages.forEach(addPage)
  keywordPages.forEach(addPage)
  semanticPages.forEach(addPage)
  // Add current page ±1 for adjacent context if room
  if (pagesToFetch.length < 15) {
    addPage(currentPage - 1)
    addPage(currentPage + 1)
  }
  // If still room, add pages from TOC sections near matched pages
  if (pagesToFetch.length < 15 && outline) {
    const matchSet = new Set([...keywordPages, ...semanticPages, currentPage])
    for (const item of outline) {
      const pn = item.pageNumber
      if (pn && matchSet.has(pn)) {
        // Add adjacent pages from same TOC section
        for (const sibling of outline) {
          if (sibling.pageNumber && !matchSet.has(sibling.pageNumber)) {
            addPage(sibling.pageNumber)
            if (pagesToFetch.length >= 15) break
          }
        }
        if (pagesToFetch.length >= 15) break
      }
    }
  }

  // 4. Gather contexts — full text for relevant pages, TOC heading only for context pages
  const uniquePages = normalizePagesToFetch(pagesToFetch, pageCount)
  const extraContexts = await Promise.all(
    uniquePages.map(async (pageNum) => {
      const outlineTitle =
        outline?.find((o) => o.pageNumber === pageNum)?.title || `Page ${pageNum}`
      if (relevantPages.has(pageNum)) {
        const pageText = await extractPageText(pageNum)
        if (pageText) {
          return `[Page ${pageNum} (TOC Section: "${outlineTitle}")]\n${pageText}`
        }
        return `[Page ${pageNum} (TOC Section: "${outlineTitle}")]\n[No extractable text]`
      }
      // Context-only pages: just the heading, not the full text
      return `[Page ${pageNum} (TOC Section: "${outlineTitle}")]`
    })
  )

  const contextText = extraContexts.filter(Boolean).join("\n\n")

  // 5. Render screenshots only for the current page and user-pinned visual pages
  // (no auto-render for math queries — Gemini uses requestImage if it needs visuals)
  const pagesToCapture = Array.from(
    new Set([currentPage, ...activeVisualPages])
  )
  const visualParts = await Promise.all(
    pagesToCapture.map(async (pageNum) => {
      try {
        const dataUrl = await renderPageToPng(pdfDocument, pageNum)
        const base64Data = dataUrl.split(",")[1]
        return {
          inlineData: {
            mimeType: "image/png",
            data: base64Data,
          },
        }
      } catch (error) {
        console.error(`Failed to capture visual for page ${pageNum}:`, error)
        return null
      }
    })
  ).then((parts) =>
    parts.filter(
      (p): p is { inlineData: { mimeType: string; data: string } } => p !== null
    )
  )

  return {
    uniquePages,
    contextText,
    visualParts,
    filteredOutline,
    pagesToCapture,
  }
}

