import * as React from "react"
import type { ResolvedOutlineItem } from "~/hooks/use-stratum-viewer"
import { flattenResolvedOutline } from "~/lib/pdf-outline"

export interface PageSuggestion {
  label: string
  page: number
  subtitle?: string
}

interface UseAiPageSuggestionsParams {
  isOpen: boolean
  inputText: string
  setInputText: (text: string) => void
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  onTogglePinPage: (page: number) => void
}

export function useAiPageSuggestions({
  isOpen,
  inputText,
  setInputText,
  currentPage,
  pageCount,
  outline,
  onTogglePinPage,
}: UseAiPageSuggestionsParams) {
  const [showSuggestions, setShowSuggestions] = React.useState(false)
  const [suggestionQuery, setSuggestionQuery] = React.useState("")
  const [suggestionIndex, setSuggestionIndex] = React.useState(0)
  const flatOutline = React.useMemo(
    () => flattenResolvedOutline(outline),
    [outline]
  )

  const suggestions = React.useMemo(() => {
    if (!showSuggestions) return []

    const options: PageSuggestion[] = []
    const queryLower = suggestionQuery.toLowerCase()
    const currentSubtitle = `Page ${currentPage}`

    if (
      !suggestionQuery ||
      "current page".includes(queryLower) ||
      currentSubtitle.toLowerCase().includes(queryLower)
    ) {
      options.push({
        label: "Current Page",
        page: currentPage,
        subtitle: currentSubtitle,
      })
    }

    flatOutline.forEach((item) => {
      const matchesTitle = item.title.toLowerCase().includes(queryLower)
      const matchesPage = String(item.pageNumber).includes(queryLower)

      if (matchesTitle || matchesPage) {
        options.push({
          label: item.title,
          page: item.pageNumber,
          subtitle: `Page ${item.pageNumber}`,
        })
      }
    })

    const parsedPage = Number.parseInt(suggestionQuery, 10)
    if (
      !Number.isNaN(parsedPage) &&
      parsedPage >= 1 &&
      parsedPage <= pageCount &&
      !options.some((option) => option.page === parsedPage)
    ) {
      options.push({
        label: `Go to Page ${parsedPage}`,
        page: parsedPage,
        subtitle: "Direct",
      })
    }

    return options.slice(0, 6)
  }, [currentPage, flatOutline, pageCount, showSuggestions, suggestionQuery])

  const clearSuggestions = React.useCallback(() => {
    setShowSuggestions(false)
    setSuggestionQuery("")
  }, [])

  const selectSuggestion = React.useCallback(
    (page: number) => {
      onTogglePinPage(page)

      const lastAtIndex = inputText.lastIndexOf("@")
      if (lastAtIndex !== -1) {
        setInputText(inputText.substring(0, lastAtIndex))
      }

      clearSuggestions()
    },
    [clearSuggestions, inputText, onTogglePinPage, setInputText]
  )

  const handleInputChange = React.useCallback(
    (value: string) => {
      setInputText(value)

      const lastAtIndex = value.lastIndexOf("@")
      if (lastAtIndex === -1) {
        clearSuggestions()
        return
      }

      const textAfterAt = value.substring(lastAtIndex + 1)
      if (/\s/.test(textAfterAt)) {
        clearSuggestions()
        return
      }

      setShowSuggestions(true)
      setSuggestionQuery(textAfterAt)
      setSuggestionIndex(0)
    },
    [clearSuggestions, setInputText]
  )

  const handleInputChangeEvent = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      handleInputChange(event.target.value)
    },
    [handleInputChange]
  )

  const handleInputKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (!showSuggestions || suggestions.length === 0) return

      if (event.key === "ArrowDown") {
        event.preventDefault()
        setSuggestionIndex((prev) => (prev + 1) % suggestions.length)
        return
      }

      if (event.key === "ArrowUp") {
        event.preventDefault()
        setSuggestionIndex(
          (prev) => (prev - 1 + suggestions.length) % suggestions.length
        )
        return
      }

      if (event.key === "Enter") {
        event.preventDefault()
        const selected = suggestions[suggestionIndex]
        if (selected) {
          selectSuggestion(selected.page)
        }
        return
      }

      if (event.key === "Escape") {
        event.preventDefault()
        clearSuggestions()
      }
    },
    [
      clearSuggestions,
      selectSuggestion,
      showSuggestions,
      suggestionIndex,
      suggestions,
    ]
  )

  /* eslint-disable react-hooks/set-state-in-effect -- clears suggestion state on dialog close; side effect, not derivation */
  React.useEffect(() => {
    if (!isOpen) {
      clearSuggestions()
    }
  }, [clearSuggestions, isOpen])
  /* eslint-enable react-hooks/set-state-in-effect */

  return {
    showSuggestions,
    suggestions,
    suggestionIndex,
    handleInputChange,
    handleInputChangeEvent,
    handleInputKeyDown,
    selectSuggestion,
  }
}
