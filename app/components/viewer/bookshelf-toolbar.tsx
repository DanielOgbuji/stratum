import {
  ArrowUpIcon,
  ArrowDownIcon,
  ClockClockwiseIcon,
  TextAaIcon,
  HardDriveIcon,
  FileIcon,
  SquaresFourIcon,
  RowsIcon,
} from "@phosphor-icons/react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"
import { Button } from "~/components/ui/button"

type SortKey = "name" | "lastOpened" | "size" | "pageCount"
type SortOrder = "asc" | "desc"

interface BookshelfToolbarProps {
  sortBy: SortKey
  onSortByChange: (value: SortKey) => void
  sortOrder: SortOrder
  onToggleSortOrder: () => void
  viewMode: "grid" | "compact"
  onToggleViewMode: () => void
}

export function BookshelfToolbar({
  sortBy,
  onSortByChange,
  sortOrder,
  onToggleSortOrder,
  viewMode,
  onToggleViewMode,
}: Readonly<BookshelfToolbarProps>) {
  return (
    <div className="mb-12 flex items-center gap-3">
      <Select
        value={sortBy}
        onValueChange={(v) => onSortByChange(v as SortKey)}
      >
        <SelectTrigger className="w-35">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="lastOpened">
            <ClockClockwiseIcon />
            Last opened
          </SelectItem>
          <SelectItem value="name">
            <TextAaIcon />
            Name
          </SelectItem>
          <SelectItem value="size">
            <HardDriveIcon />
            Size
          </SelectItem>
          <SelectItem value="pageCount">
            <FileIcon />
            Pages
          </SelectItem>
        </SelectContent>
      </Select>

      <Button
        variant="outline"
        size="icon"
        onClick={onToggleSortOrder}
        title={sortOrder === "asc" ? "Ascending" : "Descending"}
      >
        {sortOrder === "asc" ? <ArrowUpIcon /> : <ArrowDownIcon />}
      </Button>

      <Button
        variant="outline"
        size="icon"
        onClick={onToggleViewMode}
        title={viewMode === "grid" ? "Switch to compact view" : "Switch to grid view"}
        className="text-muted-foreground"
      >
        {viewMode === "grid" ? (
          <RowsIcon className="size-5" />
        ) : (
          <SquaresFourIcon className="size-5" />
        )}
      </Button>
    </div>
  )
}
