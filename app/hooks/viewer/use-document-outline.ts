import * as React from "react"

export function useDocumentOutline() {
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

  return { expandedItems, toggleItem }
}
