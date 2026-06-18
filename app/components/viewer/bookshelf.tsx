import * as React from "react"
import {
  ArrowUpIcon,
  ArrowDownIcon,
  ClockClockwiseIcon,
  TextAaIcon,
  HardDriveIcon,
  FileIcon,
  DatabaseIcon,
  LinkSimpleIcon,
  FileSearchIcon,
  MagnifyingGlassIcon,
  SquaresFourIcon,
  RowsIcon,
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
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyMedia,
} from "~/components/ui/empty"

type SortKey = "name" | "lastOpened" | "size" | "pageCount"
type SortOrder = "asc" | "desc"
type FilterKey = "all" | "local" | "linked"

interface BookshelfProps {
  documents: DocumentMetadata[]
  onOpenDocument: (id: string) => void
  onDeleteDocument: (id: string) => void
  onFileSelect: (file: File) => void
  onOpenUrl: (file: File) => void
  libraryFolderHandle: FileSystemDirectoryHandle | null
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
  libraryFolderHandle,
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
  const [filterBy, setFilterBy] = React.useState<FilterKey>("all")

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

    if (filterBy === "local") {
      result = result.filter((d) => !!d.fileData)
    } else if (filterBy === "linked") {
      result = result.filter((d) => !!d.fileHandle)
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
  }, [documents, searchQuery, sortBy, sortOrder, filterBy])

  return (
    <div className="flex h-full w-full max-w-7xl flex-col p-8 lg:p-12 xl:p-16 py-0 lg:py-0 xl:py-0 mx-auto overflow-y-auto">
      <BookshelfHeader
        onFileSelect={onFileSelect}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenUrl={onOpenUrl}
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

        <Select
          value={filterBy}
          onValueChange={(v) => setFilterBy(v as FilterKey)}
        >
          <SelectTrigger className="w-35">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              <DatabaseIcon />
              All files
            </SelectItem>
            <SelectItem value="local">
              <HardDriveIcon />
              Stored locally
            </SelectItem>
            <SelectItem value="linked">
              <LinkSimpleIcon />
              Linked files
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
              libraryFolderHandle={libraryFolderHandle}
              onOpen={() => onOpenDocument(doc.id)}
              onDelete={() => onDeleteDocument(doc.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
