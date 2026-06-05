import * as React from "react"
import { getFirstPdfFile } from "~/lib/pdf-file"

interface UsePdfDropZoneParams {
  onFileSelect: (file: File) => void
}

export function usePdfDropZone({ onFileSelect }: UsePdfDropZoneParams) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const [isDragActive, setIsDragActive] = React.useState(false)

  const handleDrag = React.useCallback((event: React.DragEvent) => {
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

  const handleDrop = React.useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()
      event.stopPropagation()
      setIsDragActive(false)

      const file = getFirstPdfFile(event.dataTransfer.files)

      if (file) {
        onFileSelect(file)
      }
    },
    [onFileSelect]
  )

  const handleFileInput = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = getFirstPdfFile(event.target.files)

      if (file) {
        onFileSelect(file)
      }
    },
    [onFileSelect]
  )

  const openFilePicker = React.useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  return {
    fileInputRef,
    isDragActive,
    handleDrag,
    handleDrop,
    handleFileInput,
    openFilePicker,
  }
}
