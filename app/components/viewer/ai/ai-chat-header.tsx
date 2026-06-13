import { InfoIcon, TrashIcon, XIcon, PlusIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"

interface AIChatHeaderProps {
  isLoading: boolean
  isStepping: boolean
  onClearChat: () => void
  onClose: () => void
  onNewSession?: () => void
  onToggleInfo?: () => void
  onMouseDown?: (e: React.MouseEvent) => void
  onTouchStart?: (e: React.TouchEvent) => void
}

export function AIChatHeader({
  isLoading,
  isStepping,
  onClearChat,
  onClose,
  onNewSession,
  onToggleInfo,
  onMouseDown,
  onTouchStart,
}: Readonly<AIChatHeaderProps>) {
  return (
    <header
      className="relative flex h-12 shrink-0 items-center justify-between border-b border-border bg-card pr-2 pl-4 select-none"
      aria-label="Chat header"
    >
      <button
        type="button"
        data-drag-handle
        onMouseDown={onMouseDown}
        onTouchStart={onTouchStart}
        className="absolute inset-0 cursor-grab active:cursor-grabbing focus-visible:outline-none"
        aria-label="Drag header to move panel"
      />

      <div className="relative z-10 flex items-center gap-1.5">
        <img src="/icons/quester.svg" alt="Quester" className="size-5 pointer-events-none" />
        <span className="text-md font-heading font-bold tracking-wider normal-case italic text-foreground select-none">
          Quester
        </span>
        {onToggleInfo && (
          <button
            type="button"
            onClick={onToggleInfo}
            className="text-muted-foreground hover:text-foreground cursor-pointer ml-0.5"
            title="API Info"
          >
            <InfoIcon className="size-3.5" />
          </button>
        )}
      </div>

      <div className="relative z-10 flex items-center gap-1.5">
        {onNewSession && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="rounded-none bg-muted text-muted-foreground hover:text-foreground"
            onClick={onNewSession}
            disabled={isLoading}
            title="Start New Chat Session"
          >
            <PlusIcon className="size-4" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-none bg-muted text-muted-foreground hover:text-destructive"
          onClick={onClearChat}
          disabled={isLoading || isStepping}
          title="Clear Active Chat History"
        >
          <TrashIcon className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-none bg-muted text-muted-foreground hover:text-destructive"
          onClick={onClose}
          aria-label="Close Chat"
        >
          <XIcon className="size-4" />
        </Button>
      </div>
    </header>
  )
}
export default AIChatHeader
