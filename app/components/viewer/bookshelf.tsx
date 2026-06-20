import * as React from "react"
import {
  ArrowUpIcon,
  ArrowDownIcon,
  ClockClockwiseIcon,
  TextAaIcon,
  HardDriveIcon,
  FileIcon,
  FileSearchIcon,
  MagnifyingGlassIcon,
  SquaresFourIcon,
  RowsIcon,
  GearIcon,
  XIcon,
  CheckIcon,
} from "@phosphor-icons/react"
import { type DocumentMetadata } from "~/lib/db"
import { BookshelfCard } from "./bookshelf-card"
import { BookshelfHeader } from "./bookshelf-header"
import { BookshelfEmptyState } from "./bookshelf-empty-state"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"
import { Button } from "~/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "~/components/ui/dialog"
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyMedia,
} from "~/components/ui/empty"
import { StorageLimitConfig } from "./storage-limit-config"
import { getLimitMb, setLimitMb, getUsageRatio } from "~/lib/opfs"

type SortKey = "name" | "lastOpened" | "size" | "pageCount"
type SortOrder = "asc" | "desc"

interface BookshelfProps {
  documents: DocumentMetadata[]
  onOpenDocument: (id: string) => void
  onDeleteDocument: (id: string) => void
  onFileSelect: (file: File) => void
  onOpenUrl: (file: File) => void
  userName?: string
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function Bookshelf({
  documents,
  onOpenDocument,
  onDeleteDocument,
  onFileSelect,
  onOpenUrl,
  userName,
}: BookshelfProps) {
  const [viewMode, setViewMode] = React.useState<"grid" | "compact">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("bookshelf_view_mode")
      if (saved === "grid" || saved === "compact") return saved
    }
    return "grid"
  })

  const [searchQuery, setSearchQuery] = React.useState("")
  const [sortBy, setSortBy] = React.useState<SortKey>("lastOpened")
  const [sortOrder, setSortOrder] = React.useState<SortOrder>("desc")
  const [usageDialogOpen, setUsageDialogOpen] = React.useState(false)
  const [pendingLimitMb, setPendingLimitMb] = React.useState(5120)
  const [usageInfo, setUsageInfo] = React.useState({ used: 0, limit: 1, ratio: 0 })

  const loadUsage = React.useCallback(async () => {
    const info = await getUsageRatio()
    setUsageInfo(info)
  }, [])

  React.useEffect(() => {
    loadUsage()
  }, [loadUsage])

  const handleUsageDialogDone = React.useCallback(async (newLimitMb: number) => {
    await setLimitMb(newLimitMb)
    setUsageDialogOpen(false)
    setPendingLimitMb(5120)
    loadUsage()
  }, [loadUsage])

  const handleUsageDialogOpen = React.useCallback(() => {
    setPendingLimitMb(usageInfo.limit > 0 ? usageInfo.limit / (1024 * 1024) : 5120)
    setUsageDialogOpen(true)
  }, [usageInfo.limit])

  const toggleViewMode = React.useCallback(() => {
    setViewMode((prev) => {
      const next = prev === "grid" ? "compact" : "grid"
      localStorage.setItem("bookshelf_view_mode", next)
      return next
    })
  }, [])

  const toggleSortOrder = React.useCallback(() => {
    setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
  }, [])

  const filtered = React.useMemo(() => {
    let result = documents

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter((d) => d.name.toLowerCase().includes(q))
    }

    result = [...result].sort((a, b) => {
      let cmp = 0
      switch (sortBy) {
        case "name":
          cmp = a.name.localeCompare(b.name)
          break
        case "lastOpened":
          cmp = a.lastOpened - b.lastOpened
          break
        case "size":
          cmp = a.size - b.size
          break
        case "pageCount":
          cmp = a.pageCount - b.pageCount
          break
      }
      return sortOrder === "asc" ? cmp : -cmp
    })

    return result
  }, [documents, searchQuery, sortBy, sortOrder])

  return (
    <>
    <div className="flex h-full w-full max-w-7xl flex-col p-8 lg:p-12 xl:p-16 py-0 lg:py-0 xl:py-0 mx-auto overflow-y-auto">
      <BookshelfHeader
        onFileSelect={onFileSelect}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenUrl={onOpenUrl}
        userName={userName}
      />

      <div className="mb-12 flex items-center gap-3">
        <Select
          value={sortBy}
          onValueChange={(v) => setSortBy(v as SortKey)}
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
          onClick={toggleSortOrder}
          title={sortOrder === "asc" ? "Ascending" : "Descending"}
        >
          {sortOrder === "asc" ? <ArrowUpIcon /> : <ArrowDownIcon />}
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={toggleViewMode}
          title={viewMode === "grid" ? "Switch to compact view" : "Switch to grid view"}
          className="text-muted-foreground"
        >
          {viewMode === "grid" ? (
            <RowsIcon className="size-5" />
          ) : (
            <SquaresFourIcon className="size-5" />
          )}
        </Button>

        <button
          type="button"
          onClick={() => handleUsageDialogOpen()}
          className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors ml-auto cursor-pointer"
          title={usageInfo.limit > 0 ? `${(usageInfo.used / 1024 / 1024 / 1024).toFixed(1)} GB of ${(usageInfo.limit / 1024 / 1024 / 1024).toFixed(1)} GB` : "No limit set"}
        >
          <svg viewBox="0 0 36 36" className="size-5 -rotate-90">
            <path
              d="M18 2.0845
                a 15.9155 15.9155 0 0 1 0 31.831
                a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeOpacity="0.15"
            />
            <path
              d="M18 2.0845
                a 15.9155 15.9155 0 0 1 0 31.831
                a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeDasharray={`${Math.min(usageInfo.ratio, 1) * 100}, 100`}
              className={
                usageInfo.ratio >= 1
                  ? "stroke-destructive"
                  : usageInfo.ratio > 0.8
                    ? "stroke-orange-500"
                    : "stroke-foreground"
              }
            />
          </svg>
          <span className="font-mono font-semibold">
            {(usageInfo.used / 1024 / 1024 / 1024).toFixed(1)} GB
            {usageInfo.limit > 0 && <span className="text-muted-foreground/50"> / {(usageInfo.limit / 1024 / 1024 / 1024).toFixed(1)} GB</span>}
          </span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <Empty className="-mt-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              {searchQuery ? (
                <MagnifyingGlassIcon />
              ) : (
                <FileSearchIcon />
              )}
            </EmptyMedia>
            <EmptyTitle>
              {searchQuery ? "No results found" : "No documents found"}
            </EmptyTitle>
            <EmptyDescription>
              {searchQuery
                ? `No documents matching "${searchQuery}"`
                : "Your library is empty"}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((doc) => (
            <BookshelfCard
              key={doc.id}
              doc={doc}
              viewMode={viewMode}
              onOpen={() => onOpenDocument(doc.id)}
              onDelete={() => onDeleteDocument(doc.id)}
            />
          ))}
        </div>
      )}
    </div>

      <Dialog open={usageDialogOpen} onOpenChange={(open) => {
        if (!open) setPendingLimitMb(5120)
        setUsageDialogOpen(open)
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Storage limit</DialogTitle>
            <DialogDescription>
              Choose how much space your documents can use
            </DialogDescription>
          </DialogHeader>
          <StorageLimitConfig
            valueMb={pendingLimitMb}
            onChange={setPendingLimitMb}
          />
          <div className="flex justify-end pt-2">
            <Button onClick={() => handleUsageDialogDone(pendingLimitMb)} className="rounded-none gap-1.5">
              <CheckIcon className="size-4" />
              Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
