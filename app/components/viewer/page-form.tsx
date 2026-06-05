import { Input } from "~/components/ui/input"
import { usePageForm } from "~/hooks/viewer/use-page-form"
import { cn } from "~/lib/utils"

export interface PageFormProps {
  currentPage: number
  currentPageLabel: string
  pageCount: number
  isReady: boolean
  onPageChange: (page: number) => void
  onPageLabelChange?: (label: string) => void
}

export function PageForm({
  currentPage,
  currentPageLabel,
  pageCount,
  isReady,
  onPageChange,
  onPageLabelChange,
}: Readonly<PageFormProps>) {
  const { inputValue, inputWidth, handleInputChange, handleSubmit, commit } =
    usePageForm({
      currentPage,
      pageCount,
      onPageChange,
      onPageLabelChange,
    })

  return (
    <form
      onSubmit={handleSubmit}
      className="flex shrink-0 items-center gap-1 px-0.5"
    >
      {currentPageLabel && currentPageLabel !== String(currentPage) && (
        <span className="mb-px shrink-0 font-mono text-[11px] text-sidebar-primary select-none">
          {currentPageLabel}
        </span>
      )}
      <span className="mb-px shrink-0 font-mono text-[11px] text-muted-foreground select-none">
        (
      </span>
      <Input
        type="text"
        id="current-page-input"
        aria-label="Current page"
        value={inputValue}
        onChange={handleInputChange}
        onBlur={commit}
        disabled={!isReady || pageCount === 0}
        className={cn(
          "h-6 px-0 text-center font-mono text-[11px] transition-[width]",
          inputWidth
        )}
      />
      <span className="mb-px shrink-0 font-mono text-[11px] text-muted-foreground select-none">
        / {pageCount || "–"}
      </span>
      <span className="mb-px shrink-0 font-mono text-[11px] text-muted-foreground select-none">
        )
      </span>
    </form>
  )
}
