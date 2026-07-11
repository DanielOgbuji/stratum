import { useState, useMemo, useCallback, useEffect } from "react"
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
  const digits = (pageCount || 0).toString().length
  if (digits >= 4) return "w-14"
  if (digits >= 3) return "w-11"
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
  const [inputValue, setInputValue] = useState(String(currentPage))
  const inputWidth = useMemo(() => getInputWidth(pageCount), [pageCount])

  /* eslint-disable react-hooks/set-state-in-effect -- syncs local input state when external page changes; inputValue is also user-editable */
  useEffect(() => {
    setInputValue(String(currentPage))
  }, [currentPage])
  /* eslint-enable react-hooks/set-state-in-effect */

  const commit = useCallback(() => {
    const trimmed = inputValue.trim()
    const asNumber = Number.parseInt(trimmed, 10)
    if (!Number.isNaN(asNumber) && asNumber >= 1 && asNumber <= pageCount) {
      onPageChange(asNumber)
      return
    }
    if (onPageLabelChange && trimmed) {
      onPageLabelChange(trimmed)
      return
    }
    setInputValue(String(currentPage))
  }, [currentPage, inputValue, onPageChange, onPageLabelChange, pageCount])

  const handleSubmit = useCallback(
    (event: React.SubmitEvent<HTMLFormElement>) => {
      event.preventDefault()
      commit()
    },
    [commit]
  )

  const handleInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setInputValue(event.target.value)
    },
    []
  )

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
