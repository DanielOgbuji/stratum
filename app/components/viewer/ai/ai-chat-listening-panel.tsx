import type { RefObject } from "react"
import { XIcon, PaperPlaneRightIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"

const WAVE_BARS = Array.from({ length: 20 }, (_, i) => `wave-bar-${i}`)

interface AIChatListeningPanelProps {
  waveContainerRef: RefObject<HTMLDivElement | null>
  onCancel: () => void
  onStop: () => void
  isTranscribing?: boolean
}

export function AIChatListeningPanel({
  waveContainerRef,
  onCancel,
  onStop,
  isTranscribing = false,
}: Readonly<AIChatListeningPanelProps>) {
  return (
    <div className="flex h-fit flex-col justify-between border-t border-border bg-card p-3 gap-4">
      <div className="flex w-full items-start justify-between">
        <div className="flex items-center gap-2 pl-1 mt-1">
          <span className="relative flex h-2 w-2">
            {!isTranscribing && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-none bg-destructive opacity-75" />
            )}
            <span className={`relative inline-flex h-2 w-2 rounded-none ${isTranscribing ? "bg-muted-foreground animate-pulse" : "bg-destructive"}`} />
          </span>
          <span className="font-heading text-[10px] font-semibold tracking-wider text-foreground uppercase italic select-none">
            {isTranscribing ? "Transcribing voice..." : "Listening..."}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onCancel}
            disabled={isTranscribing}
            className="h-6 w-6 rounded-none border border-border text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            title="Cancel Voice Input"
          >
            <XIcon className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="default"
            size="icon"
            onClick={onStop}
            disabled={isTranscribing}
            className="h-6 w-6 rounded-none bg-primary text-primary-foreground hover:bg-primary/90"
            title="Transcribe and Send"
          >
            <PaperPlaneRightIcon className="size-3.5" />
          </Button>
        </div>
      </div>

      <div
        ref={waveContainerRef}
        className="mt-2 flex h-8 w-full items-end justify-between px-1"
      >
        {WAVE_BARS.map((id) => (
          <span
            key={id}
            style={{
              transformOrigin: "bottom",
              transform: "scaleY(0.25)",
              transition: "transform 0.05s ease-out",
            }}
            className={`h-7 w-1 transition-colors duration-200 ${isTranscribing ? "bg-muted/40" : "bg-destructive/80"}`}
          />
        ))}
      </div>
    </div>
  )
}
export default AIChatListeningPanel
