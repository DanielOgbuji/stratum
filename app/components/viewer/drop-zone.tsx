import { useState, useCallback } from "react"
import { ArrowLineDownIcon, BookOpenTextIcon } from "@phosphor-icons/react"
import { cn } from "~/lib/utils"
import { getFirstPdfFile } from "~/lib/pdf-file"
import {
  Card,
  CardContent,
} from "~/components/ui/card"

interface DropZoneProps {
  onFileSelect: (file: File, handle?: FileSystemFileHandle) => void
  className?: string
}

export function DropZone({ onFileSelect, className }: Readonly<DropZoneProps>) {
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = useCallback(
    (file: File) => {
      setError(null)
      if (file.type !== "application/pdf") {
        setError("Only PDF files are supported.")
        return
      }
      onFileSelect(file)
    },
    [onFileSelect]
  )

  const openFilePicker = useCallback(() => {
    if ("showOpenFilePicker" in window) {
      window.showOpenFilePicker({
        types: [{ description: "PDF", accept: { "application/pdf": [".pdf"] } }],
      }).then(async ([handle]) => {
        const file = await handle.getFile()
        onFileSelect(file, handle)
      }).catch(() => {
        // user cancelled — do nothing
      })
      return
    }
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".pdf,application/pdf"
    input.onchange = () => {
      const file = input.files?.[0]
      if (file) handleFile(file)
    }
    input.click()
  }, [onFileSelect, handleFile])

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragging(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = getFirstPdfFile(e.dataTransfer.files)
    if (file) handleFile(file)
  }

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-label="Open or drop a PDF file"
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          openFilePicker()
        }
      }}
      onClick={openFilePicker}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "w-full cursor-pointer select-none",
        "bg-card/50 border border-border/60",
        "overflow-visible ring-0",
        "p-0",
        "transition-all duration-300 ease-out",
        "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        "hover:border-sidebar-primary/20 hover:bg-card",
        isDragging && "border-primary/70 bg-accent/40",
        className
      )}
    >
      <CardContent className="flex flex-row items-center gap-5 px-0">
        <div
          className={cn(
            "flex shrink-0 items-center justify-center text-muted-foreground transition-colors duration-300",
            "group-hover/card:text-foreground p-5 bg-sidebar-primary/5 border-r-4 border-sidebar-primary/20",
            isDragging && "text-primary"
          )}
        >
          {isDragging ? (
            <ArrowLineDownIcon weight="thin" className="size-8" />
          ) : (
            <BookOpenTextIcon weight="thin" className="size-8 text-sidebar-primary" />
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          <h2 className="font-heading text-base font-normal leading-none text-foreground">
            {isDragging ? "Drop to open" : "Open a document"}
          </h2>
          <p className="font-sans text-xs leading-none text-muted-foreground">
            {isDragging
              ? "Release to load into the viewer"
              : "Drag a PDF here, or click anywhere to browse"}
          </p>
        </div>

        {error && (
          <p role="alert" className="font-sans text-xs text-destructive">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
