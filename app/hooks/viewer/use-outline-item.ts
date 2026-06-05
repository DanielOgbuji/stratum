import * as React from "react"
import type { ResolvedOutlineItem } from "~/hooks/use-stratum-viewer"

interface UseOutlineItemParams {
  item: ResolvedOutlineItem
  itemKey: string
  expandedItems: Set<string>
  onToggleItem: (itemKey: string) => void
  onPageSelect: (page: number) => void
}

export function useOutlineItem({
  item,
  itemKey,
  expandedItems,
  onToggleItem,
  onPageSelect,
}: UseOutlineItemParams) {
  const hasChildren = item.items.length > 0
  const isExpanded = expandedItems.has(itemKey)
  const pageNumber = item.pageNumber
  const hasPage = typeof pageNumber === "number"

  const handleToggle = React.useCallback(
    (event: React.SyntheticEvent) => {
      event.stopPropagation()
      onToggleItem(itemKey)
    },
    [itemKey, onToggleItem]
  )

  const handleSelect = React.useCallback(() => {
    if (hasPage) {
      onPageSelect(pageNumber)
      return
    }

    if (hasChildren) {
      onToggleItem(itemKey)
    }
  }, [hasChildren, hasPage, itemKey, onPageSelect, onToggleItem, pageNumber])

  return {
    hasChildren,
    isExpanded,
    pageNumber,
    hasPage,
    handleToggle,
    handleSelect,
  }
}
