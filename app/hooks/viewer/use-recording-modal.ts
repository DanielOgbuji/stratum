import * as React from "react"
import type { RecordingStatus } from "~/hooks/use-stratum-viewer"

interface UseRecordingModalParams {
  status: RecordingStatus
  videoUrl: string | null
  onClose: () => void
}

export function useRecordingModal({
  status,
  videoUrl,
  onClose,
}: UseRecordingModalParams) {
  const handleOpenChange = React.useCallback(
    (open: boolean) => {
      if (!open) {
        onClose()
      }
    },
    [onClose]
  )

  const handleDownload = React.useCallback(() => {
    if (!videoUrl) return

    const anchor = document.createElement("a")
    anchor.href = videoUrl
    anchor.download = `stratum-flipbook-${Date.now()}.mp4`
    anchor.click()
  }, [videoUrl])

  return {
    isOpen: status !== "idle",
    handleOpenChange,
    handleDownload,
    title: getRecordingTitle(status),
    description: getRecordingDescription(status),
  }
}

function getRecordingTitle(status: RecordingStatus) {
  if (status === "preparing") return "Preparing flipbook"
  if (status === "recording") return "Recording active"
  if (status === "finished") return "Video ready"
  return ""
}

function getRecordingDescription(status: RecordingStatus) {
  if (status === "preparing") {
    return "Generating textures and caching page renders..."
  }

  if (status === "recording") {
    return "Do not close the page. The flipbook is rendering animation frames..."
  }

  if (status === "finished") {
    return "Your MP4 video has been compiled successfully."
  }

  return ""
}
