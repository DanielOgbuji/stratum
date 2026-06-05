import * as React from "react"
import { getFirstPdfFile } from "~/lib/pdf-file"

interface UseFullscreenDropOverlayParams {
  onFileSelect: (file: File) => void
}

export function useFullscreenDropOverlay({
  onFileSelect,
}: UseFullscreenDropOverlayParams) {
  const [showOverlay, setShowOverlay] = React.useState(false)

  React.useEffect(() => {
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

  return showOverlay
}
