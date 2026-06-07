import { TrashIcon, XIcon, PlusIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"

interface AIChatHeaderProps {
  isLoading: boolean
  isStepping: boolean
  onClearChat: () => void
  onClose: () => void
  onNewSession?: () => void
  onMouseDown?: (e: React.MouseEvent) => void
  onTouchStart?: (e: React.TouchEvent) => void
}

export function AIChatHeader({
  isLoading,
  isStepping,
  onClearChat,
  onClose,
  onNewSession,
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

      <div className="relative z-10 pointer-events-none flex items-center gap-1.5">
        <span className="text-md font-heading font-bold tracking-wider text-foreground normal-case italic underline decoration-1 decoration-destructive underline-offset-1 select-none">
          Quester
        </span>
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
