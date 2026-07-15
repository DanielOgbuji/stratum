import { useState, useRef } from "react"
import {
  PlusIcon,
  CheckIcon,
  PencilIcon,
  TrashIcon,
  ChatTextIcon,
} from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import { ScrollArea } from "~/components/ui/scroll-area"
import { cn } from "~/lib/utils"
import type { ChatSession } from "~/lib/db"

/* ------------------------------------------------------------------ */
/*  Single session row                                                 */
/* ------------------------------------------------------------------ */

interface HistorySessionItemProps {
  session: ChatSession
  isActive: boolean
  onSwitch: () => void
  onDelete: () => void
  onRename: (title: string) => void
}

function HistorySessionItem({
  session,
  isActive,
  onSwitch,
  onDelete,
  onRename,
}: Readonly<HistorySessionItemProps>) {
  const [isEditing, setIsEditing] = useState(false)
  const [title, setTitle] = useState(session.title)
  const isClickingSaveRef = useRef(false)

  const handleSave = () => {
    if (title.trim() && title !== session.title) {
      onRename(title.trim())
    }
    setIsEditing(false)
  }

  const handleBlur = () => {
    if (!isClickingSaveRef.current) {
      handleSave()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSave()
    } else if (e.key === "Escape") {
      setTitle(session.title)
      setIsEditing(false)
    }
  }

  const date = session.updatedAt
    ? new Date(session.updatedAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : ""

  const handleKeyDownRow = (e: React.KeyboardEvent) => {
    if (isEditing) return
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      onSwitch()
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      className={cn(
        "group flex w-full cursor-pointer items-center gap-3 border-b border-border px-4 py-3 text-left transition-colors outline-none focus-visible:bg-muted/50",
        isActive
          ? "bg-primary/5"
          : "bg-transparent hover:bg-muted/20"
      )}
      onClick={isEditing ? undefined : onSwitch}
      onKeyDown={handleKeyDownRow}
      aria-current={isActive ? "true" : undefined}
    >
      {/* Active indicator dot */}
      <span
        className={cn(
          "size-1.5 shrink-0 rounded-full transition-colors",
          isActive ? "bg-primary" : "bg-border"
        )}
        aria-hidden
      />

      {/* Title + date */}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {isEditing ? (
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            autoFocus
            onFocus={(e) => e.target.select()}
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-transparent font-mono text-xs text-foreground outline-none"
          />
        ) : (
          <span className="truncate font-mono text-xs font-bold text-foreground">
            {session.title}
          </span>
        )}
        <span className="text-[10px] tracking-wide text-muted-foreground">{date}</span>
      </div>

      {/* Actions — always visible for tablet/touch */}
      <div className="flex shrink-0 items-center gap-0.5">
        {isEditing ? (
          <Button
            key="save-btn"
            variant="ghost"
            size="icon-sm"
            onPointerDown={() => {
              isClickingSaveRef.current = true
            }}
            onClick={(e) => {
              e.stopPropagation()
              isClickingSaveRef.current = false
              handleSave()
            }}
            aria-label="Save name"
          >
            <CheckIcon />
          </Button>
        ) : (
          <Button
            key="edit-btn"
            variant="ghost"
            size="icon-sm"
            onClick={(e) => {
              e.stopPropagation()
              setIsEditing(true)
            }}
            aria-label="Rename session"
          >
            <PencilIcon />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground hover:text-destructive"
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
          aria-label="Delete session"
        >
          <TrashIcon />
        </Button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Full history tab content                                           */
/* ------------------------------------------------------------------ */

interface AIChatHistoryProps {
  sessions: ChatSession[]
  currentSessionId: string | null
  onNewSession: () => void
  onSwitchSession: (sessionId: string) => void
  onDeleteSession: (sessionId: string) => void
  onRenameSession: (sessionId: string, title: string) => void
  onSwitchToChat: () => void
}

export function AIChatHistory({
  sessions,
  currentSessionId,
  onNewSession,
  onSwitchSession,
  onDeleteSession,
  onRenameSession,
  onSwitchToChat,
}: Readonly<AIChatHistoryProps>) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5 pr-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground select-none">
            Sessions
          </span>
          <span className="font-mono text-[10px] text-muted-foreground/60 select-none">
            {sessions.length}
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => {
            onNewSession()
            onSwitchToChat()
          }}
          title="New Chat"
        >
          <PlusIcon className="size-3.5" />
        </Button>
      </div>

      {/* Session list or empty state */}
      {sessions.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 select-none">
          <ChatTextIcon className="size-8 text-muted-foreground/30" />
          <span className="text-xs text-muted-foreground">
            No conversations yet
          </span>
          <Button
            variant="link"
            size="sm"
            className="text-xs text-primary"
            onClick={() => {
              onNewSession()
              onSwitchToChat()
            }}
          >
            Start a new chat
          </Button>
        </div>
      ) : (
        <ScrollArea className="h-full">
          <div className="flex flex-col">
            {sessions.map((sess) => (
              <HistorySessionItem
                key={sess.id}
                session={sess}
                isActive={sess.id === currentSessionId}
                onSwitch={() => {
                  onSwitchSession(sess.id)
                  onSwitchToChat()
                }}
                onDelete={() => onDeleteSession(sess.id)}
                onRename={(title) => onRenameSession(sess.id, title)}
              />
            ))}
          </div>
        </ScrollArea>
      )}
    </div>
  )
}

export default AIChatHistory
