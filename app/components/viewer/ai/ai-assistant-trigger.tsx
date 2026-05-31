import * as React from "react"
import { Sparkle } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"

interface AIAssistantTriggerProps {
  isOpen: boolean
  onClick: () => void
  isToolbarHidden: boolean
}

export function AIAssistantTrigger({
  isOpen,
  onClick,
  isToolbarHidden,
}: AIAssistantTriggerProps) {
  if (isOpen) return null

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={onClick}
      className={`absolute right-4 z-20 h-10 w-10 rounded-none bg-popover/70 text-popover-foreground shadow-md ring-1 ring-foreground/10 transition-all duration-200 before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 hover:bg-popover hover:scale-105 ${
        isToolbarHidden ? "bottom-16" : "bottom-3"
      }`}
      aria-label="Toggle AI Assistant"
    >
      <Sparkle className="size-4.5 text-sidebar-primary" />
    </Button>
  )
}
