import * as React from "react"
import { UploadSimple } from "@phosphor-icons/react"
import { getFirstPdfFile } from "~/lib/pdf-file"

export interface FullScreenDropOverlayProps {
  onFileSelect: (file: File) => void
}

export function FullScreenDropOverlay({
  onFileSelect,
}: FullScreenDropOverlayProps) {
  const [showOverlay, setShowOverlay] = React.useState(false)

  React.useEffect(() => {
    const handleDragEnter = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.dataTransfer?.types.includes("Files")) {
        setShowOverlay(true)
      }
    }

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
    }

    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.clientX === 0 && e.clientY === 0) {
        setShowOverlay(false)
      }
    }

    const handleDrop = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setShowOverlay(false)

      const file = getFirstPdfFile(e.dataTransfer?.files)

      if (file) {
        onFileSelect(file)
      }
    }

    window.addEventListener("dragenter", handleDragEnter)
    window.addEventListener("dragover", handleDragOver)
    window.addEventListener("dragleave", handleDragLeave)
    window.addEventListener("drop", handleDrop)

    return () => {
      window.removeEventListener("dragenter", handleDragEnter)
      window.removeEventListener("dragover", handleDragOver)
      window.removeEventListener("dragleave", handleDragLeave)
      window.removeEventListener("drop", handleDrop)
    }
  }, [onFileSelect])

  if (!showOverlay) return null

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-3 bg-background/90 backdrop-blur-sm">
      <UploadSimple className="size-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">Drop to open</p>
    </div>
  )
}
