import type { RefObject } from "react"
import { XIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"

const WAVE_BARS = Array.from({ length: 20 }, (_, i) => `wave-bar-${i}`)

interface AIChatListeningPanelProps {
  waveContainerRef: RefObject<HTMLDivElement | null>
  onToggleListening: () => void
}

export function AIChatListeningPanel({
  waveContainerRef,
  onToggleListening,
}: Readonly<AIChatListeningPanelProps>) {
  return (
    <div className="flex h-fit flex-col justify-between border-t border-border bg-card p-3">
      <div className="flex w-full items-start justify-between">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-none bg-destructive opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-none bg-destructive" />
          </span>
          <span className="font-heading text-[10px] font-semibold tracking-wider text-foreground uppercase italic select-none">
            Listening...
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onToggleListening}
          className="h-6 w-6 rounded-none border border-transparent bg-muted text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          title="Cancel Voice Input"
        >
          <XIcon className="size-4" />
        </Button>
      </div>

      <div
        ref={waveContainerRef}
        className="mt-2 flex h-6 w-full items-end justify-between px-1"
      >
        {WAVE_BARS.map((id) => (
          <span
            key={id}
            style={{
              transformOrigin: "bottom",
              transform: "scaleY(0.25)",
              transition: "transform 0.05s ease-out",
            }}
            className="h-5 w-1 bg-destructive/80"
          />
        ))}
      </div>
    </div>
  )
}
