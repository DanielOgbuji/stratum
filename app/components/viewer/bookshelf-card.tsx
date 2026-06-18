import * as React from "react"
import { type DocumentMetadata } from "~/lib/db"
import { getDocumentStorageStatus } from "~/hooks/use-viewer-session"
import { useViewerSessionProgress } from "~/hooks/use-viewer-session-progress"
import { BookshelfCardGrid } from "./bookshelf-card-grid"
import { BookshelfCardCompact } from "./bookshelf-card-compact"

interface BookshelfCardProps {
  doc: DocumentMetadata
  onOpen: () => void
  onDelete: () => void
  viewMode: "grid" | "compact"
  libraryFolderHandle: FileSystemDirectoryHandle | null
}

function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "Just now"
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return "Yesterday"
  return `${days}d ago`
}

export function BookshelfCard({
  doc,
  onOpen,
  onDelete,
  viewMode,
  libraryFolderHandle,
}: BookshelfCardProps) {
  const { loadProgress } = useViewerSessionProgress()
  const [currentPage, setCurrentPage] = React.useState<number>(1)

  React.useEffect(() => {
    loadProgress(doc.id).then((page) => {
      if (page) setCurrentPage(page)
    })
  }, [doc.id, loadProgress])

  const totalPages = doc.pageCount || 1
  const readPercent = Math.min(
    100,
    Math.round((currentPage / totalPages) * 100)
  )

  const remainingPages = Math.max(0, totalPages - currentPage)
  const totalMinutes = Math.round(remainingPages * 1.5)
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  const timeLeft = remainingPages === 0
    ? "Completed"
    : hours > 0
      ? `About ${hours}h ${mins}m left`
      : `About ${mins}m left`

  const fileSizeStr = (doc.size / (1024 * 1024)).toFixed(1) + " MB"
  const lastOpenedRelative = formatRelativeTime(doc.lastOpened)
  const storageStatus = getDocumentStorageStatus(doc, libraryFolderHandle)

  if (viewMode === "compact") {
    return (
      <BookshelfCardCompact
        name={doc.name.replace(/\.pdf$/i, "")}
        coverUrl={doc.coverUrl}
        currentPage={currentPage}
        totalPages={totalPages}
        readPercent={readPercent}
        storageStatus={storageStatus}
        onOpen={onOpen}
        onDelete={onDelete}
      />
    )
  }

  return (
    <BookshelfCardGrid
      name={doc.name.replace(/\.pdf$/i, "")}
      coverUrl={doc.coverUrl}
      lastOpenedRelative={lastOpenedRelative}
      currentPage={currentPage}
      totalPages={totalPages}
      readPercent={readPercent}
      remainingPages={remainingPages}
      fileSizeStr={fileSizeStr}
      timeLeft={timeLeft}
      storageStatus={storageStatus}
      onOpen={onOpen}
      onDelete={onDelete}
    />
  )
}
