import * as React from "react";
import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer";
import { usePDFPageThumbnail } from "~/hooks/use-pdf-page-thumbnail";
import { Spinner } from "~/components/ui/spinner";
import { cn } from "~/lib/utils";

interface PDFPageThumbnailProps {
  pdfDocument: PDFDocumentProxy | null;
  pageNumber: number;
  isActive: boolean;
  onClick: () => void;
}

export function PDFPageThumbnail({
  pdfDocument,
  pageNumber,
  isActive,
  onClick,
}: PDFPageThumbnailProps) {
  const { canvasRef, loading, error } = usePDFPageThumbnail(pdfDocument, pageNumber);

  return (
    <button
      onClick={onClick}
      className={cn(
        "group flex flex-col items-center gap-1.5 p-2 rounded-none border text-left cursor-pointer transition-all duration-150 w-full focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-foreground/50 focus-visible:ring-offset-2",
        isActive
          ? "border-foreground/30 bg-foreground/10"
          : "border-transparent hover:border-foreground/10 hover:bg-foreground/5"
      )}
      aria-label={`Go to page ${pageNumber}`}
    >
      <div className="relative aspect-3/4 w-full bg-card shadow-xs border border-border flex items-center justify-center overflow-hidden rounded-none">
        <canvas
          ref={canvasRef}
          className={cn(
            "w-full h-full object-contain transition-opacity duration-300",
            loading || error ? "opacity-0" : "opacity-100"
          )}
        />
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-card rounded-none">
            <Spinner className="size-4 text-muted-foreground" />
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-card text-[10px] text-muted-foreground rounded-none">
            Error
          </div>
        )}
      </div>
      <span
        className={cn(
          "text-[10px] font-mono select-none",
          isActive
            ? "text-foreground font-semibold"
            : "text-muted-foreground group-hover:text-foreground"
        )}
      >
        {pageNumber}
      </span>
    </button>
  );
}
