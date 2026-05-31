import * as React from "react"
import { Button } from "~/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip"

export interface ToolbarButtonProps {
  tooltip: React.ReactNode
  variant?: React.ComponentProps<typeof Button>["variant"]
  size?: React.ComponentProps<typeof Button>["size"]
  onClick?: () => void
  disabled?: boolean
  className?: string
  children?: React.ReactNode
}

export function ToolbarButton({
  tooltip,
  children,
  variant,
  size,
  onClick,
  disabled,
  className,
}: Readonly<ToolbarButtonProps>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant={variant ?? "ghost"}
          size={size ?? "icon"}
          onClick={onClick}
          disabled={disabled}
          className={className}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}
