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
  CaretDoubleLeftIcon,
  CaretDoubleRightIcon,
  CameraIcon,
  VideoCameraIcon,
  CornersOutIcon,
  DotsThreeIcon,
} from "@phosphor-icons/react"

interface ToolbarUtilitiesMenuProps {
  isReady: boolean
  currentPage: number
  pageCount: number
  onFirstPage: () => void
  onLastPage: () => void
  onTakeScreenshot: () => void
  onStartRecording: () => void
  recordingStatus: "idle" | "preparing" | "recording" | "finished"
  controlsPosition: string
  toggleFullscreen: () => void
}

export function ToolbarUtilitiesMenu({
  isReady,
  currentPage,
  pageCount,
  onFirstPage,
  onLastPage,
  onTakeScreenshot,
  onStartRecording,
  recordingStatus,
  controlsPosition,
  toggleFullscreen,
}: Readonly<ToolbarUtilitiesMenuProps>) {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <DotsThreeIcon weight="bold" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>More actions</TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        align="center"
        side={controlsPosition === "top" ? "bottom" : "top"}
      >
        <DropdownMenuItem
          onClick={onFirstPage}
          disabled={!isReady || currentPage <= 1}
        >
          <CaretDoubleLeftIcon className="mr-2 h-4 w-4" />
          First page
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={onLastPage}
          disabled={!isReady || currentPage >= pageCount}
        >
          <CaretDoubleRightIcon className="mr-2 h-4 w-4" />
          Last page
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onTakeScreenshot} disabled={!isReady}>
          <CameraIcon className="mr-2 h-4 w-4" />
          Screenshot (Alt+Q)
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={onStartRecording}
          disabled={!isReady || recordingStatus !== "idle"}
        >
          <VideoCameraIcon className="mr-2 h-4 w-4" />
          {recordingStatus === "idle"
            ? "Record loop (Alt+R)"
            : "Recording\u2026"}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={toggleFullscreen}>
          <CornersOutIcon className="mr-2 h-4 w-4" />
          Fullscreen
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
