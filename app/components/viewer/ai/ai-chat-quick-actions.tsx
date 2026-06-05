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
    <div className="flex gap-1.5 border-t border-border/40 bg-card/50 p-2">
      <Button
        variant="outline"
        size="sm"
        disabled={isLoading}
        onClick={() => onQuickAction("page")}
        className="h-7 flex-1 rounded-none border-border text-[10px] font-medium"
      >
        Summarize Page
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={isLoading || !hasOutline}
        onClick={() => onQuickAction("outline")}
        className="h-7 flex-1 rounded-none border-border text-[10px] font-medium disabled:opacity-50"
      >
        Overview Outline
      </Button>
    </div>
  )
}
