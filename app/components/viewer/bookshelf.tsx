import * as React from "react"
import { type DocumentMetadata } from "~/lib/db"
import { BookshelfCard } from "./bookshelf-card"
import { BookshelfHeader } from "./bookshelf-header"
import { BookshelfEmptyState } from "./bookshelf-empty-state"

interface BookshelfProps {
  documents: DocumentMetadata[]
  onOpenDocument: (id: string) => void
  onDeleteDocument: (id: string) => void
  onFileSelect: (file: File) => void
  libraryFolderActive: boolean
  onSetupFolder: () => void
}

export function Bookshelf({
  documents,
  onOpenDocument,
  onDeleteDocument,
  onFileSelect,
  libraryFolderActive,
  onSetupFolder,
}: BookshelfProps) {
  const [viewMode, setViewMode] = React.useState<"grid" | "compact">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("bookshelf_view_mode")
      if (saved === "grid" || saved === "compact") return saved
    }
    return "grid"
  })

  const toggleViewMode = React.useCallback(() => {
    setViewMode((prev) => {
      const next = prev === "grid" ? "compact" : "grid"
      localStorage.setItem("bookshelf_view_mode", next)
      return next
    })
  }, [])

  return (
    <div className="flex h-full w-full max-w-7xl flex-col p-8 lg:p-12 xl:p-16 py-0 lg:py-0 xl:py-0 mx-auto overflow-y-auto">
      <BookshelfHeader
        viewMode={viewMode}
        toggleViewMode={toggleViewMode}
        libraryFolderActive={libraryFolderActive}
        onSetupFolder={onSetupFolder}
        onFileSelect={onFileSelect}
      />

      {documents.length === 0 ? (
        <BookshelfEmptyState />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {documents.map((doc) => (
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
  )
}
