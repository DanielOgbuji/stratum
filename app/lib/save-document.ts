import { db, evictStaleData, type DocumentMetadata } from "~/lib/db"
import { renderPageToPng } from "~/lib/pdf-render"
import { getPdfFingerprint } from "~/hooks/viewer/engine/pdf-document"
import { saveToOpfs } from "~/lib/opfs"
import type { StratumAppInstance, PDFDocumentProxy } from "~/types/engine"

export async function saveDocumentToBookshelf(
  instance: StratumAppInstance,
  wrappedPdfDoc: PDFDocumentProxy,
  source: File,
) {
  const fingerprint = getPdfFingerprint(wrappedPdfDoc)
  if (!fingerprint || !(source instanceof File)) return

  try {
    await saveToOpfs(fingerprint, source)
  } catch {
    return
  }

  try {
    const existingDoc = await db.documents.get(fingerprint)
    const coverUrl = (existingDoc && existingDoc.coverUrl)
      ? existingDoc.coverUrl
      : await renderPageToPng(wrappedPdfDoc, 1)

    const docData: DocumentMetadata = {
      id: fingerprint,
      name: source.name,
      size: source.size,
      pageCount: instance.pageCount,
      coverUrl,
      lastOpened: Date.now(),
    }

    await db.documents.put(docData)
    await evictStaleData()
  } catch (err) {
    console.error("Failed to save document to bookshelf:", err)
  }
}
