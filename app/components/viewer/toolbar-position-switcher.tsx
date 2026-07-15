import { Button } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip"
import {
  ArrowFatLineUpIcon,
  ArrowFatLineDownIcon,
  EyeSlashIcon,
} from "@phosphor-icons/react"

interface ToolbarPositionSwitcherProps {
  controlsPosition: string
  onPositionChange?: (pos: "top" | "bottom" | "hidden") => void
}

export function ToolbarPositionSwitcher({
  controlsPosition,
  onPositionChange,
}: Readonly<ToolbarPositionSwitcherProps>) {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              {controlsPosition === "top" ? (
                <ArrowFatLineUpIcon />
              ) : (
                <ArrowFatLineDownIcon />
              )}
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>Toolbar position</TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        align="center"
        side={controlsPosition === "top" ? "bottom" : "top"}
      >
        <DropdownMenuItem onClick={() => onPositionChange?.("top")}>
          <ArrowFatLineUpIcon className="mr-2 h-4 w-4" />
          Move to top
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onPositionChange?.("bottom")}>
          <ArrowFatLineDownIcon className="mr-2 h-4 w-4" />
          Move to bottom
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onPositionChange?.("hidden")}>
          <EyeSlashIcon className="mr-2 h-4 w-4" />
          Hide toolbar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
