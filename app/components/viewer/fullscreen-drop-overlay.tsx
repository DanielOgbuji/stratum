import { useState, useEffect } from "react"
import { UploadSimpleIcon } from "@phosphor-icons/react"
import { getFirstPdfFile } from "~/lib/pdf-file"

export interface FullScreenDropOverlayProps {
  onFileSelect: (file: File) => void
}

export function FullScreenDropOverlay({
  onFileSelect,
}: Readonly<FullScreenDropOverlayProps>) {
  // eslint-disable-next-line local-rules/no-invisible-state -- state controls component render via imperatively-checked conditional, not directly in JSX expression
  const [showOverlay, setShowOverlay] = useState(false)

  useEffect(() => {
    const handleDragEnter = (event: DragEvent) => {
      event.preventDefault()
      event.stopPropagation()
      if (event.dataTransfer?.types.includes("Files")) {
        setShowOverlay(true)
      }
    }

    const handleDragOver = (event: DragEvent) => {
      event.preventDefault()
      event.stopPropagation()
    }

    const handleDragLeave = (event: DragEvent) => {
      event.preventDefault()
      event.stopPropagation()
      if (event.clientX === 0 && event.clientY === 0) {
        setShowOverlay(false)
      }
    }

    const handleDrop = (event: DragEvent) => {
      event.preventDefault()
      event.stopPropagation()
      setShowOverlay(false)
      const file = getFirstPdfFile(event.dataTransfer?.files)
      if (file) onFileSelect(file)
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
      <UploadSimpleIcon className="size-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">Drop to open</p>
    </div>
  )
}
