import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog"
import { Button } from "~/components/ui/button"
import { Spinner } from "~/components/ui/spinner"
import { FileArrowDownIcon, ArrowsClockwiseIcon } from "@phosphor-icons/react"
import { useCallback } from "react"
import type { RecordingStatus } from "~/hooks/use-stratum-viewer"

interface RecordingModalProps {
  status: RecordingStatus
  videoUrl: string | null
  onClose: () => void
}

export function RecordingModal({
  status,
  videoUrl,
  onClose,
}: Readonly<RecordingModalProps>) {
  const handleOpenChange = useCallback(
    (open: boolean) => { if (!open) onClose() },
    [onClose]
  )
  const handleDownload = useCallback(() => {
    if (!videoUrl) return
    const anchor = document.createElement("a")
    anchor.href = videoUrl
    anchor.download = `stratum-flipbook-${Date.now()}.mp4`
    anchor.click()
  }, [videoUrl])
  const isOpen = status !== "idle"
  let title = ""
  let description = ""
  if (status === "preparing") {
    title = "Preparing flipbook"
    description = "Generating textures and caching page renders..."
  } else if (status === "recording") {
    title = "Recording active"
    description = "Do not close the page. The flipbook is rendering animation frames..."
  } else if (status === "finished") {
    title = "Video ready"
    description = "Your MP4 video has been compiled successfully."
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex min-h-48 flex-col items-center justify-center border border-dashed border-border bg-muted/30 p-6">
          {status === "preparing" && (
            <div className="flex flex-col items-center gap-3">
              <Spinner className="size-6" />
              <span className="text-xs text-muted-foreground">
                Pre-rendering pages...
              </span>
            </div>
          )}

          {status === "recording" && (
            <div className="flex flex-col items-center gap-3">
              <div className="relative flex size-8 items-center justify-center">
                <span className="absolute inline-flex size-full animate-ping bg-destructive/40" />
                <span className="relative inline-flex size-3 bg-destructive" />
              </div>
              <span className="animate-pulse text-xs text-destructive">
                Recording canvas...
              </span>
            </div>
          )}

          {status === "finished" && videoUrl && (
            <div className="w-full">
              <div className="relative aspect-video w-full overflow-hidden border border-border bg-muted">
                <video
                  src={videoUrl}
                  controls
                  autoPlay
                  loop
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          {status === "finished" ? (
            <>
              <Button variant="outline" onClick={onClose}>
                <ArrowsClockwiseIcon data-icon="inline-start" />
                Record again
              </Button>
              <Button onClick={handleDownload}>
                <FileArrowDownIcon data-icon="inline-start" />
                Download video
              </Button>
            </>
          ) : (
            <Button variant="secondary" className="w-full" onClick={onClose}>
              Cancel recording
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
