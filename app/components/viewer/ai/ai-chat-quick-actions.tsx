import { Button } from "~/components/ui/button"
import type { AIQuickAction } from "~/components/viewer/ai/ai-chat-types"

interface AIChatQuickActionsProps {
  isLoading: boolean
  hasOutline: boolean
  onQuickAction: (type: AIQuickAction) => void
}

export function AIChatQuickActions({
  isLoading,
  hasOutline,
  onQuickAction,
}: AIChatQuickActionsProps) {
  return (
    <div className="flex items-center gap-1 border-t border-border/40 bg-card/50 px-2 py-1.5">
      <Button
        variant="ghost"
        size="xs"
        disabled={isLoading}
        onClick={() => onQuickAction("page")}
        className="border border-border/30 text-muted-foreground hover:border-foreground/30 hover:text-foreground disabled:opacity-50 disabled:pointer-events-none"
      >
        Summarize Page
      </Button>
      <Button
        variant="ghost"
        size="xs"
        disabled={isLoading || !hasOutline}
        onClick={() => onQuickAction("outline")}
        className="border border-border/30 text-muted-foreground hover:border-foreground/30 hover:text-foreground disabled:opacity-50 disabled:pointer-events-none"
      >
        Overview Outline
      </Button>
    </div>
  )
}
