import * as React from "react"
import { CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react"
import { cn } from "~/lib/utils"
import type { ResolvedOutlineItem } from "~/hooks/use-stratum-viewer"

interface DocumentOutlineProps {
  items: ResolvedOutlineItem[]
  currentPage: number
  onPageSelect: (page: number) => void
}

interface OutlineItemsProps extends DocumentOutlineProps {
  expandedItems: Set<string>
  onToggleItem: (itemKey: string) => void
  depth?: number
  parentKey?: string
}

interface OutlineItemProps extends Omit<OutlineItemsProps, "items"> {
  item: ResolvedOutlineItem
  itemKey: string
}

function OutlineItem({
  item,
  itemKey,
  expandedItems,
  onToggleItem,
  onPageSelect,
  currentPage,
  depth = 0,
}: OutlineItemProps) {
  const hasChildren = item.items.length > 0
  const isExpanded = expandedItems.has(itemKey)
  const pageNumber = item.pageNumber
  const hasPage = typeof pageNumber === "number"

  const handleToggle = (event: React.SyntheticEvent) => {
    event.stopPropagation()
    onToggleItem(itemKey)
  }

  return (
    <React.Fragment>
      <div
        className={cn(
          "flex w-full items-start rounded-none border border-transparent font-heading text-xs transition-colors duration-150 focus-within:border-border hover:bg-foreground/5",
          currentPage === pageNumber && "bg-foreground/10 font-semibold",
          `toc-depth-${Math.min(depth, 5)}`
        )}
      >
        {hasChildren && (
          <button
            type="button"
            onClick={handleToggle}
            className="mr-1.5 mt-1 shrink-0 cursor-pointer p-1 text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-hidden"
            aria-label={isExpanded ? "Collapse" : "Expand"}
          >
            {isExpanded ? (
              <CaretDownIcon className="size-3.5" />
            ) : (
              <CaretRightIcon className="size-3.5" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (hasPage) {
              onPageSelect(pageNumber)
              return
            }

            if (hasChildren) {
              onToggleItem(itemKey)
            }
          }}
          disabled={!hasPage && !hasChildren}
          className={cn(
            "flex min-w-0 flex-1 items-start justify-between py-1.5 pr-3 text-left outline-hidden",
            !hasPage && !hasChildren
              ? "cursor-default text-muted-foreground"
              : "cursor-pointer text-foreground"
          )}
        >
          <span className="break-words whitespace-normal pr-2">{item.title}</span>
          {hasPage && (
            <span className="shrink-0 pt-0.5 font-mono text-[10px] text-muted-foreground">
              P. {pageNumber}
            </span>
          )}
        </button>
      </div>

      {hasChildren && isExpanded && (
        <div className="flex flex-col">
          <OutlineItems
            items={item.items}
            expandedItems={expandedItems}
            onToggleItem={onToggleItem}
            onPageSelect={onPageSelect}
            currentPage={currentPage}
            depth={depth + 1}
            parentKey={itemKey}
          />
        </div>
      )}
    </React.Fragment>
  )
}

function OutlineItems({
  items,
  expandedItems,
  onToggleItem,
  onPageSelect,
  currentPage,
  depth = 0,
  parentKey = "",
}: OutlineItemsProps) {
  return items.map((item, index) => {
    const itemKey = parentKey ? `${parentKey}-${index}` : `${index}`

    return (
      <OutlineItem
        key={itemKey}
        item={item}
        itemKey={itemKey}
        expandedItems={expandedItems}
        onToggleItem={onToggleItem}
        onPageSelect={onPageSelect}
        currentPage={currentPage}
        depth={depth}
      />
    )
  })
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
