import { useState } from "react"
import { InfoIcon, TrashIcon, XIcon, FolderIcon, PlusIcon, PencilIcon, CheckIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "~/components/ui/popover"
import type { ChatSession } from "~/lib/db"

interface AIChatHeaderProps {
  isLoading: boolean
  isStepping: boolean
  showQuotaStatus: boolean
  onToggleQuotaStatus: () => void
  onClearChat: () => void
  onClose: () => void
  onMouseDown?: (e: React.MouseEvent) => void
  onTouchStart?: (e: React.TouchEvent) => void
  // Sessions props
  sessions: ChatSession[]
  currentSessionId: string | null
  onNewSession: () => void
  onSwitchSession: (sessionId: string) => void
  onDeleteSession: (sessionId: string) => void
  onRenameSession: (sessionId: string, title: string) => void
}

interface SessionItemProps {
  session: ChatSession
  isActive: boolean
  onSwitch: () => void
  onDelete: () => void
  onRename: (title: string) => void
}

function SessionItem({
  session,
  isActive,
  onSwitch,
  onDelete,
  onRename,
}: Readonly<SessionItemProps>) {
  const [isEditing, setIsEditing] = useState(false)
  const [title, setTitle] = useState(session.title)

  const handleSave = () => {
    if (title.trim() && title !== session.title) {
      onRename(title.trim())
    }
    setIsEditing(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSave()
    } else if (e.key === "Escape") {
      setTitle(session.title)
      setIsEditing(false)
    }
  }

  return (
    <div
      className={`group flex items-center justify-between border p-1 px-1.5 text-[10px] font-mono transition-colors duration-150 ${
        isActive
          ? "border-primary/30 bg-primary/5 text-foreground font-semibold"
          : "border-border/40 hover:bg-muted text-muted-foreground"
      }`}
    >
      {isEditing ? (
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          autoFocus
          onFocus={(e) => e.target.select()}
          className={`h-4 w-[75%] bg-transparent border-0 p-0 text-[10px] font-mono focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 ${
            isActive ? "text-foreground font-semibold" : "text-muted-foreground"
          }`}
        />
      ) : (
        <button
          type="button"
          onClick={onSwitch}
          className="max-w-[70%] truncate text-left cursor-pointer font-mono"
          title={session.title}
        >
          {session.title}
        </button>
      )}

      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
        {isEditing ? (
          <button
            type="button"
            onClick={handleSave}
            className="text-primary hover:text-primary/80 cursor-pointer"
            title="Save Name"
          >
            <CheckIcon className="size-3" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="text-muted-foreground hover:text-foreground cursor-pointer"
            title="Rename Session"
          >
            <PencilIcon className="size-3" />
          </button>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
          className="text-muted-foreground hover:text-destructive cursor-pointer"
          title="Delete Session"
        >
          <TrashIcon className="size-3" />
        </button>
      </div>
    </div>
  )
}

export function AIChatHeader({
  isLoading,
  isStepping,
  showQuotaStatus,
  onToggleQuotaStatus,
  onClearChat,
  onClose,
  onMouseDown,
  onTouchStart,
  sessions,
  currentSessionId,
  onNewSession,
  onSwitchSession,
  onDeleteSession,
  onRenameSession,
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
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-none bg-muted text-muted-foreground hover:text-primary"
          onClick={onNewSession}
          disabled={isLoading || isStepping || showQuotaStatus}
          title="New Chat Session"
        >
          <PlusIcon className="size-4" />
        </Button>

        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="rounded-none bg-muted text-muted-foreground hover:text-primary"
              disabled={isLoading || isStepping || showQuotaStatus}
              title="Chat Sessions"
            >
              <FolderIcon className="size-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-56 p-2 select-none">
            <PopoverHeader className="flex flex-row items-center justify-between border-b border-border/40 pb-2">
              <PopoverTitle className="text-[9px] font-bold uppercase pl-1 tracking-wider text-muted-foreground">
                Sessions
              </PopoverTitle>
              <Button
                variant="outline"
                size="sm"
                className="h-5 px-1.5 rounded-none text-[8.5px] font-bold flex items-center gap-1 border-primary/20 text-primary hover:bg-primary/5 cursor-pointer"
                onClick={onNewSession}
              >
                <PlusIcon className="size-2.5" />
                New Chat
              </Button>
            </PopoverHeader>
            <div className="flex max-h-48 flex-col gap-1 overflow-y-auto">
              {sessions.map((sess) => (
                <SessionItem
                  key={sess.id}
                  session={sess}
                  isActive={sess.id === currentSessionId}
                  onSwitch={() => onSwitchSession(sess.id)}
                  onDelete={() => onDeleteSession(sess.id)}
                  onRename={(title) => onRenameSession(sess.id, title)}
                />
              ))}
            </div>
          </PopoverContent>
        </Popover>

        <Button
          variant="ghost"
          size="icon-sm"
          className={`rounded-none ${showQuotaStatus
            ? "text-sidebar-primary"
            : "bg-muted text-muted-foreground hover:text-primary"
            }`}
          onClick={onToggleQuotaStatus}
          title="Show API Burn Rates & Info"
        >
          <InfoIcon className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-none bg-muted text-muted-foreground hover:text-destructive"
          onClick={onClearChat}
          disabled={isLoading || isStepping || showQuotaStatus}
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
