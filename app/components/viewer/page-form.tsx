import * as React from "react"
import { Input } from "~/components/ui/input"
import { cn } from "~/lib/utils"

export interface PageFormProps {
  currentPage: number
  currentPageLabel: string
  pageCount: number
  isReady: boolean
  onPageChange: (page: number) => void
  onPageLabelChange?: (label: string) => void
}

function getInputWidth(pageCount: number) {
  const d = (pageCount || 0).toString().length
  if (d >= 4) return "w-14"
  if (d >= 3) return "w-11"
  return "w-9"
}

export function PageForm({
  currentPage,
  currentPageLabel,
  pageCount,
  isReady,
  onPageChange,
  onPageLabelChange,
}: Readonly<PageFormProps>) {
  const [inputValue, setInputValue] = React.useState(String(currentPage))
  const inputWidth = React.useMemo(() => getInputWidth(pageCount), [pageCount])

  React.useEffect(() => {
    setInputValue(String(currentPage))
  }, [currentPage])

  const commit = () => {
    const trimmed = inputValue.trim()
    const asNumber = Number.parseInt(trimmed, 10)
    if (!Number.isNaN(asNumber) && asNumber >= 1 && asNumber <= pageCount) {
      onPageChange(asNumber)
    } else if (onPageLabelChange && trimmed) {
      onPageLabelChange(trimmed)
    } else {
      setInputValue(String(currentPage))
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        commit()
      }}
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
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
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
