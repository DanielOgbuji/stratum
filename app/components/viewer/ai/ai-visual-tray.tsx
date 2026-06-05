import * as React from "react"
import type { PDFDocumentProxy } from "~/hooks/use-stratum-viewer"
import { usePDFPageThumbnail } from "~/hooks/use-pdf-page-thumbnail"
import { Spinner } from "~/components/ui/spinner"
import { cn } from "~/lib/utils"
import { Image, Check } from "@phosphor-icons/react"

interface AIVisualTrayProps {
  pdfDocument: PDFDocumentProxy | null
  activeVisualPages: number[]
  toggleVisualPage: (pageNum: number) => void
  currentPage: number
  referencedPages: number[]
}

interface VisualThumbnailProps {
  pdfDocument: PDFDocumentProxy | null
  pageNumber: number
  isAutoSent: boolean
  isSelected: boolean
  onClick: () => void
}

function VisualThumbnail({
  pdfDocument,
  pageNumber,
  isAutoSent,
  isSelected,
  onClick,
}: VisualThumbnailProps) {
  const { canvasRef, loading, error } = usePDFPageThumbnail(
    pdfDocument,
    pageNumber
  )

  return (
    <button
      onClick={onClick}
      className={cn(
        "group relative flex w-16 cursor-pointer flex-col items-center gap-1 border p-1 text-left transition-all duration-150 focus-visible:ring-2 focus-visible:ring-foreground/50 focus-visible:outline-hidden",
        isSelected || isAutoSent
          ? "border-foreground/30 bg-foreground/5"
          : "border-transparent hover:border-foreground/10 hover:bg-foreground/5"
      )}
      aria-label={`Toggle image for page ${pageNumber}`}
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
          <div className="absolute inset-0 flex items-center justify-center bg-card">
            <Spinner className="size-3 text-muted-foreground" />
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-card text-[9px] text-muted-foreground">
            Error
          </div>
        )}

        {/* Selected or Auto Indicator */}
        {(isSelected || isAutoSent) && (
          <div className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center bg-foreground text-background">
            <Check className="size-2.5 font-bold" />
          </div>
        )}
      </div>

      <span className="font-mono text-[9px] text-muted-foreground group-hover:text-foreground">
        Page {pageNumber}{" "}
        {isAutoSent && <span className="text-[8px] opacity-75">(Auto)</span>}
      </span>
    </button>
  )
}

export function AIVisualTray({
  pdfDocument,
  activeVisualPages,
  toggleVisualPage,
  currentPage,
  referencedPages,
}: AIVisualTrayProps) {
  // Combine unique pages that can be toggled
  const allAvailablePages = React.useMemo(() => {
    const pages = new Set<number>()
    // Always include current page
    pages.add(currentPage)
    // Add referenced pages from vector search or context
    referencedPages.forEach((p) => pages.add(p))
    return Array.from(pages).sort((a, b) => a - b)
  }, [currentPage, referencedPages])

  if (allAvailablePages.length === 0) return null

  return (
    <div className="flex flex-col border-b border-border bg-background p-2">
      <div className="flex items-center gap-1.5 px-1 pb-1">
        <Image className="size-3.5 text-muted-foreground" />
        <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          Visual Context (Screenshots)
        </span>
      </div>

      <div className="flex w-full scrollbar-thin gap-2 overflow-x-auto py-1">
        {allAvailablePages.map((pageNum) => {
          const isAutoSent = pageNum === currentPage
          const isSelected = activeVisualPages.includes(pageNum)

          return (
            <VisualThumbnail
              key={pageNum}
              pdfDocument={pdfDocument}
              pageNumber={pageNum}
              isAutoSent={isAutoSent}
              isSelected={isSelected}
              onClick={() => {
                if (!isAutoSent) {
                  toggleVisualPage(pageNum)
                }
              }}
            />
          )
        })}
      </div>
    </div>
  )
}
