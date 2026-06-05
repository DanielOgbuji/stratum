import {
  isPdfOutlineItemArray,
  resolvePdfOutline,
  type ResolvedOutlineItem,
} from "~/lib/pdf-outline"
import type { PDFDocumentProxy } from "~/hooks/stratum-viewer/types"

export function isPDFDocumentProxy(obj: unknown): obj is PDFDocumentProxy {
  return (
    typeof obj === "object" &&
    obj !== null &&
    "getPage" in obj &&
    typeof (obj as Record<string, unknown>).getPage === "function"
  )
}

export function getPdfFingerprint(pdfDoc: {
  fingerprints?: string[]
  fingerprint?: string
}) {
  if (pdfDoc.fingerprints && pdfDoc.fingerprints.length > 0) {
    return pdfDoc.fingerprints[0]
  }

  return pdfDoc.fingerprint
}

export async function resolveDocumentOutline(
  pdfDoc: PDFDocumentProxy
): Promise<ResolvedOutlineItem[] | null> {
  const rawOutline = await pdfDoc.getOutline()

  if (!isPdfOutlineItemArray(rawOutline)) {
    return null
  }

  return resolvePdfOutline(pdfDoc, rawOutline)
}
