import type { ComponentProps, ReactNode } from "react"
import { Button } from "~/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip"

export interface ToolbarButtonProps {
  tooltip: ReactNode
  variant?: ComponentProps<typeof Button>["variant"]
  size?: ComponentProps<typeof Button>["size"]
  onClick?: () => void
  disabled?: boolean
  className?: string
  children?: ReactNode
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
