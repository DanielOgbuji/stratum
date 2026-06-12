import { DownloadSimpleIcon } from "@phosphor-icons/react"
import { useInstallPrompt } from "~/hooks/use-install-prompt"
import { Button } from "~/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip"

export function InstallAppButton() {
  const { canInstall, promptInstall } = useInstallPrompt()

  if (!canInstall) return null

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          onClick={promptInstall}
          aria-label="Install app"
        >
          <DownloadSimpleIcon className="size-5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent className="rounded-none">Install app</TooltipContent>
    </Tooltip>
  )
}
