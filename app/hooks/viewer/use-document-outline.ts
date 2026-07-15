import * as React from "react"
import type { ResolvedOutlineItem } from "~/hooks/use-stratum-viewer"

interface UseDocumentOutlineParams {
  items: ResolvedOutlineItem[]
  currentPage: number
}

function findFirstPage(item: ResolvedOutlineItem): number | null {
  if (item.pageNumber !== null) return item.pageNumber
  for (const child of item.items) {
    const p = findFirstPage(child)
    if (p !== null) return p
  }
  return null
}

function getEndPage(items: ResolvedOutlineItem[], index: number): number {
  for (let j = index + 1; j < items.length; j++) {
    const siblingPage = findFirstPage(items[j])
    if (siblingPage !== null) return siblingPage
  }
  return Infinity
}

function isPageInRange(
  startPage: number,
  endPage: number,
  currentPage: number
): boolean {
  return currentPage >= startPage && currentPage < endPage
}

interface OutlineCtx {
  currentPage: number
  parentKey: string
  parentEndPage: number
  depth: number
}

function collectActiveOutlineKeys(
  items: ResolvedOutlineItem[],
  ctx: OutlineCtx
): Set<string> {
  const active = new Set<string>()

  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    const itemKey = ctx.parentKey
      ? `${ctx.parentKey}-${i}`
      : `${i}`

    const startPage = findFirstPage(item)
    if (startPage === null) continue

    const endPage = Math.min(getEndPage(items, i), ctx.parentEndPage)
    const containsPage = isPageInRange(startPage, endPage, ctx.currentPage)

    const childKeys =
      item.items.length > 0
        ? collectActiveOutlineKeys(item.items, {
            currentPage: ctx.currentPage,
            parentKey: itemKey,
            parentEndPage: endPage,
            depth: ctx.depth + 1,
          })
        : new Set<string>()

    if (containsPage || childKeys.size > 0) {
      active.add(itemKey)
      childKeys.forEach((k) => active.add(k))
    }
  }

  return active
}

export function useDocumentOutline({
  items,
  currentPage,
}: UseDocumentOutlineParams) {
  const [expandedItems, setExpandedItems] = React.useState<Set<string>>(
    () => new Set()
  )

  React.useEffect(() => {
    if (items.length === 0) return
    const keys = collectActiveOutlineKeys(items, {
      currentPage,
      parentKey: "",
      parentEndPage: Infinity,
      depth: 0,
    })
    setExpandedItems(keys)
  }, [items, currentPage])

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

  return { expandedItems, toggleItem }
}
