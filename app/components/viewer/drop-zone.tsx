import { useState, useRef, useCallback } from "react"
import { Button } from "~/components/ui/button"
import { FileArrowDownIcon } from "@phosphor-icons/react"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { getFirstPdfFile } from "~/lib/pdf-file"
import { cn } from "~/lib/utils"

interface DropZoneProps {
  onFileSelect: (file: File, handle?: FileSystemFileHandle) => void
}

export function DropZone({ onFileSelect }: DropZoneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [isDragActive, setIsDragActive] = useState(false)

  const handleDrag = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (event.type === "dragenter" || event.type === "dragover") {
      setIsDragActive(true)
      return
    }
    if (event.type === "dragleave") {
      setIsDragActive(false)
    }
  }, [])

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()
      event.stopPropagation()
      setIsDragActive(false)
      const file = getFirstPdfFile(event.dataTransfer.files)
      if (file) onFileSelect(file)
    },
    [onFileSelect]
  )

  const handleFileInput = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = getFirstPdfFile(event.target.files)
      if (file) onFileSelect(file)
    },
    [onFileSelect]
  )

  const openFilePicker = useCallback(async () => {
    if ("showOpenFilePicker" in window) {
      try {
        const [handle] = await window.showOpenFilePicker({
          types: [{ description: "PDF", accept: { "application/pdf": [".pdf"] } }],
        })
        const file = await handle.getFile()
        onFileSelect(file, handle)
        return
      } catch {
        // user cancelled or API unavailable — fall through to input fallback
      }
    }
    fileInputRef.current?.click()
  }, [onFileSelect])

  return (
    <Card
      className={cn(
        "w-full max-w-sm transition-colors",
        isDragActive && "border-primary"
      )}
      onDragEnter={handleDrag}
      onDragOver={handleDrag}
      onDragLeave={handleDrag}
      onDrop={handleDrop}
    >
      <input
        type="file"
        title="dropzone"
        ref={fileInputRef}
        onChange={handleFileInput}
        accept="application/pdf"
        className="hidden"
      />

      <CardHeader>
        <CardTitle className="font-heading text-base font-normal">
          Open a document
        </CardTitle>
        <CardDescription>
          Drag a PDF here or select one from your files.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <div
          className={cn(
            "flex items-center justify-center border border-dashed border-border py-10 transition-colors",
            isDragActive && "border-primary bg-primary/5"
          )}
        >
          <FileArrowDownIcon className="size-8 text-muted-foreground" />
        </div>
      </CardContent>

      <CardFooter>
        <Button className="w-full" onClick={openFilePicker}>
          Select File
        </Button>
      </CardFooter>
    </Card>
  )
}
