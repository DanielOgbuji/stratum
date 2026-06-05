import * as React from "react"

interface UsePageFormParams {
  currentPage: number
  pageCount: number
  onPageChange: (page: number) => void
  onPageLabelChange?: (label: string) => void
}

function getInputWidth(pageCount: number) {
  const digits = (pageCount || 0).toString().length
  if (digits >= 4) return "w-14"
  if (digits >= 3) return "w-11"
  return "w-9"
}

export function usePageForm({
  currentPage,
  pageCount,
  onPageChange,
  onPageLabelChange,
}: UsePageFormParams) {
  const [inputValue, setInputValue] = React.useState(String(currentPage))
  const inputWidth = React.useMemo(() => getInputWidth(pageCount), [pageCount])

  React.useEffect(() => {
    setInputValue(String(currentPage))
  }, [currentPage])

  const commit = React.useCallback(() => {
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

  const handleSubmit = React.useCallback(
    (event: React.SubmitEvent<HTMLFormElement>) => {
      event.preventDefault()
      commit()
    },
    [commit]
  )

  const handleInputChange = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setInputValue(event.target.value)
    },
    []
  )

  return {
    inputValue,
    inputWidth,
    handleInputChange,
    handleSubmit,
    commit,
  }
}
