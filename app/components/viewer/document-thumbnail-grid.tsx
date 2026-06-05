import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer"
import { useDocumentPages } from "~/hooks/viewer/use-document-pages"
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
}: DocumentThumbnailGridProps) {
  const pages = useDocumentPages(pageCount)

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
