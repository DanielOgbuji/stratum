import * as React from "react"
import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer"
import { usePDFPageThumbnail } from "~/hooks/use-pdf-page-thumbnail"
import { Spinner } from "~/components/ui/spinner"
import { cn } from "~/lib/utils"

interface PDFPageThumbnailProps {
  pdfDocument: PDFDocumentProxy | null
  pageNumber: number
  isActive: boolean
  onClick: () => void
}

export function PDFPageThumbnail({
  pdfDocument,
  pageNumber,
  isActive,
  onClick,
}: PDFPageThumbnailProps) {
  const { canvasRef, loading, error } = usePDFPageThumbnail(
    pdfDocument,
    pageNumber
  )

  return (
    <button
      onClick={onClick}
      className={cn(
        "group flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-none border p-2 text-left transition-all duration-150 focus-visible:ring-2 focus-visible:ring-foreground/50 focus-visible:ring-offset-2 focus-visible:outline-hidden",
        isActive
          ? "border-foreground/30 bg-foreground/10"
          : "border-transparent hover:border-foreground/10 hover:bg-foreground/5"
      )}
      aria-label={`Go to page ${pageNumber}`}
    >
      <div className="relative flex aspect-3/4 w-full items-center justify-center overflow-hidden rounded-none border border-border bg-card shadow-xs">
        <canvas
          ref={canvasRef}
          className={cn(
            "h-full w-full object-contain transition-opacity duration-300",
            loading || error ? "opacity-0" : "opacity-100"
          )}
        />
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center rounded-none bg-card">
            <Spinner className="size-4 text-muted-foreground" />
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center rounded-none bg-card text-[10px] text-muted-foreground">
            Error
          </div>
        )}
      </div>
      <span
        className={cn(
          "font-mono text-[10px] select-none",
          isActive
            ? "font-semibold text-foreground"
            : "text-muted-foreground group-hover:text-foreground"
        )}
      >
        {pageNumber}
      </span>
    </button>
  )
}
