import type { ResolvedOutlineItem } from "~/hooks/use-stratum-viewer"
import { useDocumentOutline } from "~/hooks/viewer/use-document-outline"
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
}: Readonly<DocumentOutlineProps>) {
  const { expandedItems, toggleItem } = useDocumentOutline({
    items,
    currentPage,
  })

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
