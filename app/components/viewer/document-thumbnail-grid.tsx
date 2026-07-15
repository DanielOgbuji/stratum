import { useMemo } from "react"
import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer"
import { PDFPageThumbnail } from "~/components/viewer/pdf-page-thumbnail"

interface DocumentThumbnailGridProps {
  pageCount: number
  currentPage: number
  pdfDocument: PDFDocumentProxy | null
  onPageSelect: (page: number) => void
}

export function DocumentThumbnailGrid({
  pageCount,
  currentPage,
  pdfDocument,
  onPageSelect,
}: Readonly<DocumentThumbnailGridProps>) {
  const pages = useMemo(
    () => Array.from({ length: pageCount }, (_, index) => index + 1),
    [pageCount]
  )

  return (
    <div className="grid grid-cols-2 gap-3 p-3">
      {pages.map((pageNumber) => (
        <PDFPageThumbnail
          key={pageNumber}
          pdfDocument={pdfDocument}
          pageNumber={pageNumber}
          isActive={currentPage === pageNumber}
          onClick={() => onPageSelect(pageNumber)}
        />
      ))}
    </div>
  )
}
