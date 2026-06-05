import * as React from "react"

type NavigationTab = "contents" | "thumbnails"

interface UseDocumentNavigationParams {
  hasOutline: boolean
  onPageSelect: (page: number) => void
}

export function useDocumentNavigation({
  hasOutline,
  onPageSelect,
}: UseDocumentNavigationParams) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState<NavigationTab>("thumbnails")
  const [hasUserSelectedTab, setHasUserSelectedTab] = React.useState(false)
  const hasUserSelectedTabRef = React.useRef(hasUserSelectedTab)

  React.useEffect(() => {
    hasUserSelectedTabRef.current = hasUserSelectedTab
  }, [hasUserSelectedTab])

  React.useEffect(() => {
    if (!hasUserSelectedTabRef.current) {
      setActiveTab(hasOutline ? "contents" : "thumbnails")
    }
  }, [hasOutline])

  const handleTabChange = React.useCallback((value: string) => {
    setActiveTab(value as NavigationTab)
    setHasUserSelectedTab(true)
  }, [])

  const handlePageSelect = React.useCallback(
    (page: number) => {
      onPageSelect(page)
      setIsOpen(false)
    },
    [onPageSelect]
  )

  return {
    isOpen,
    setIsOpen,
    activeTab,
    handleTabChange,
    handlePageSelect,
  }
}
