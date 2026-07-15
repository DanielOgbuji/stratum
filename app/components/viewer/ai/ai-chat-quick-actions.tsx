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
}: Readonly<AIChatQuickActionsProps>) {
  return (
    <div className="flex items-center gap-1 border-t border-border/40 bg-card/50 px-2 py-1.5">
      <Button
        variant="outline"
        size="sm"
        disabled={isLoading}
        onClick={() => onQuickAction("page")}
      >
        Summarize Page
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={isLoading || !hasOutline}
        onClick={() => onQuickAction("outline")}
      >
        Overview Outline
      </Button>
    </div>
  )
}
