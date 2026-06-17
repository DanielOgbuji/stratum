import { db, evictStaleData, type DocumentMetadata } from "~/lib/db"
import { renderPageToPng } from "~/lib/pdf-render"
import { getPdfFingerprint } from "~/hooks/viewer/engine/pdf-document"
import type { StratumAppInstance, PDFDocumentProxy } from "~/types/engine"

export async function saveDocumentToBookshelf(
  instance: StratumAppInstance,
  wrappedPdfDoc: PDFDocumentProxy,
  source: File,
  libraryFolderHandle: FileSystemDirectoryHandle | null,
  pendingFileHandleRef: { current: FileSystemFileHandle | null }
) {
  const fingerprint = getPdfFingerprint(wrappedPdfDoc)
  if (!fingerprint || !(source instanceof File)) return

  let savedToFolder = false
  if (libraryFolderHandle) {
    try {
      const perm = await libraryFolderHandle.queryPermission({ mode: "readwrite" })
      if (perm === "granted" || (await libraryFolderHandle.requestPermission({ mode: "readwrite" })) === "granted") {
        const fileHandle = await libraryFolderHandle.getFileHandle(`${fingerprint}.pdf`, { create: true })
        const writable = await fileHandle.createWritable()
        await writable.write(source)
        await writable.close()
        savedToFolder = true
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "SecurityError")) {
        console.error("Failed to save to library folder:", err)
      }
    }
  }

  try {
    const existingDoc = await db.documents.get(fingerprint)
    const coverUrl = (existingDoc && existingDoc.coverUrl)
      ? existingDoc.coverUrl
      : await renderPageToPng(wrappedPdfDoc, 1)

    const shouldStoreBlob = !savedToFolder && source.size <= 50 * 1024 * 1024
    const handle = pendingFileHandleRef.current

    const docData: DocumentMetadata = {
      id: fingerprint,
      name: source.name,
      size: source.size,
      pageCount: instance.pageCount,
      coverUrl,
      lastOpened: Date.now(),
      fileData: shouldStoreBlob ? source : undefined,
      fileHandle: handle ?? existingDoc?.fileHandle,
    }

    if (handle) {
      pendingFileHandleRef.current = null
    }

    await db.documents.put(docData)
    await evictStaleData()
  } catch (err) {
    console.error("Failed to save document to bookshelf:", err)
  }
}
