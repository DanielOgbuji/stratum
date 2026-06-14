import * as React from "react"
import {
  PlusIcon,
  FolderOpenIcon,
  SquaresFourIcon,
  RowsIcon,
} from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip"

interface BookshelfHeaderProps {
  viewMode: "grid" | "compact"
  toggleViewMode: () => void
  libraryFolderActive: boolean
  onSetupFolder: () => void
  onFileSelect: (file: File) => void
}

export function BookshelfHeader({
  viewMode,
  toggleViewMode,
  libraryFolderActive,
  onSetupFolder,
  onFileSelect,
}: BookshelfHeaderProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null)

  const isFolderSyncSupported = typeof window !== "undefined" && "showDirectoryPicker" in window

  const triggerSelect = React.useCallback(() => {
    inputRef.current?.click()
  }, [])

  const handleFileChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) {
        onFileSelect(file)
      }
      if (inputRef.current) {
        inputRef.current.value = ""
      }
    },
    [onFileSelect]
  )

  return (
    <div className="mb-12 flex items-end justify-between border-b border-border pb-6 gap-4 flex-wrap">
      <div className="flex items-center gap-4">
        <img
          src="/icons/logo-light.svg"
          alt="Stratum"
          className="h-16 w-auto dark:hidden"
        />
        <img
          src="/icons/logo-dark.svg"
          alt="Stratum"
          className="hidden h-16 w-auto dark:block"
        />
        <div>
          <h1 className="font-heading italic text-4xl text-foreground">Library</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Recent documents and gallery catalogue
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleViewMode}
          className="rounded-none text-muted-foreground"
          title={viewMode === "grid" ? "Switch to compact view" : "Switch to grid view"}
        >
          {viewMode === "grid" ? (
            <RowsIcon className="size-5" />
          ) : (
            <SquaresFourIcon className="size-5" />
          )}
        </Button>

        {isFolderSyncSupported && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                onClick={onSetupFolder}
                className="rounded-none gap-2"
              >
                <FolderOpenIcon className={libraryFolderActive ? "size-4 text-emerald-500" : "size-4 text-muted-foreground"} />
                <span>{libraryFolderActive ? "Active" : "Set Library Folder"}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent className="rounded-none max-w-64">
              {libraryFolderActive
                ? "Library folder is configured and connected"
                : "Pick a folder — Stratum creates a subfolder to store documents locally, avoiding repeated file-access prompts"}
            </TooltipContent>
          </Tooltip>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={handleFileChange}
        />
        <Button onClick={triggerSelect} className="rounded-none gap-2">
          <PlusIcon />
          <span>Open Document</span>
        </Button>
      </div>
    </div>
  )
}
