import { UploadSimple } from "@phosphor-icons/react"
import { useFullscreenDropOverlay } from "~/hooks/viewer/use-fullscreen-drop-overlay"

export interface FullScreenDropOverlayProps {
  onFileSelect: (file: File) => void
}

export function FullScreenDropOverlay({
  onFileSelect,
}: FullScreenDropOverlayProps) {
  const showOverlay = useFullscreenDropOverlay({ onFileSelect })

  if (!showOverlay) return null

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-3 bg-background/90 backdrop-blur-sm">
      <UploadSimple className="size-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">Drop to open</p>
    </div>
  )
}
