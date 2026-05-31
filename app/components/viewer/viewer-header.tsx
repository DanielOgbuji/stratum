import * as React from "react"
import {
  CaretLeftIcon,
  GearIcon,
  MoonIcon,
  SunIcon,
  Sparkle,
} from "@phosphor-icons/react"
import { useTheme } from "next-themes"
import { Button } from "~/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip"
import { cn } from "~/lib/utils"
import type { ViewerSource } from "~/hooks/use-viewer-session"

interface ViewerHeaderProps {
  source: ViewerSource
  onCloseDocument: () => void
  onToggleSettings: () => void
  onToggleAi?: () => void
  isAiOpen?: boolean
}

function getSourceName(source: ViewerSource) {
  if (!source) {
    return ""
  }

  return typeof source === "string" ? source : source.name
}

export function ViewerHeader({
  source,
  onCloseDocument,
  onToggleSettings,
  onToggleAi,
  isAiOpen,
}: Readonly<ViewerHeaderProps>) {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  const sourceName = getSourceName(source)
  const hasDocument = Boolean(source)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  const toggleTheme = React.useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark")
  }, [theme, setTheme])

  let themeIcon: React.ReactNode = null
  if (mounted) {
    themeIcon = theme === "dark" ? <SunIcon /> : <MoonIcon />
  }

  return (
    <header
      className={cn(
        "flex h-12 items-center justify-between px-2.5 transition-colors duration-200 select-none",
        hasDocument
          ? "border-b border-border bg-card text-card-foreground"
          : "h-16 border-b border-transparent bg-background px-8 text-foreground"
      )}
    >
      <div className="flex items-center gap-2">
        {hasDocument ? (
          <Button variant="ghost" size="sm" onClick={onCloseDocument}>
            <CaretLeftIcon data-icon="inline-start" />
            Back
          </Button>
        ) : (
          <span className="font-heading text-lg">Stratum</span>
        )}
      </div>

      {hasDocument && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="max-w-64 cursor-help truncate text-xs text-muted-foreground">
              {sourceName}
            </span>
          </TooltipTrigger>
          <TooltipContent className="rounded-none">{sourceName}</TooltipContent>
        </Tooltip>
      )}

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={toggleTheme}
          aria-label="Toggle theme"
        >
          {themeIcon}
        </Button>

        {hasDocument && (
          <>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onToggleAi}
              className={cn(isAiOpen && "bg-accent text-sidebar-primary")}
              aria-label="Toggle AI Assistant"
            >
              <Sparkle />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onToggleSettings}
              aria-label="Settings"
            >
              <GearIcon />
            </Button>
          </>
        )}
      </div>
    </header>
  )
}
