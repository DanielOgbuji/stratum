import * as React from "react"
import type { ResolvedOutlineItem } from "~/hooks/use-stratum-viewer"
import { OutlineItems } from "./outline-item"

interface DocumentOutlineProps {
  items: ResolvedOutlineItem[]
  currentPage: number
  onPageSelect: (page: number) => void
}

export function DocumentOutline({
  items,
  currentPage,
  onPageSelect,
}: DocumentOutlineProps) {
  const [expandedItems, setExpandedItems] = React.useState<Set<string>>(
    new Set()
  )

  const toggleItem = React.useCallback((itemKey: string) => {
    setExpandedItems((prev) => {
      const next = new Set(prev)

      if (next.has(itemKey)) {
        next.delete(itemKey)
      } else {
        next.add(itemKey)
      }

      return next
    })
  }, [])

  return (
    <OutlineItems
      items={items}
      expandedItems={expandedItems}
      onToggleItem={toggleItem}
      onPageSelect={onPageSelect}
      currentPage={currentPage}
    />
  )
}
