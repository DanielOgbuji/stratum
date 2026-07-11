import { useState, useCallback, useEffect } from "react"
import { useTheme } from "next-themes"
import {
  CaretLeftIcon,
  GearIcon,
  MoonStarsIcon,
  SunIcon,
  MagnifyingGlassIcon,
} from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import { InstallAppButton } from "~/components/ui/install-button"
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
  onSearch?: () => void
}

export function ViewerHeader({
  source,
  onCloseDocument,
  onToggleSettings,
  onSearch,
}: Readonly<ViewerHeaderProps>) {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  // eslint-disable-next-line local-rules/no-derived-state-in-effect, react-hooks/set-state-in-effect -- SSR hydration gate; not derived state
  useEffect(() => { setMounted(true) }, [])

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark")
  }, [theme, setTheme])

  const getSourceName = (source: ViewerSource) => {
    if (!source) return ""
    return typeof source === "string" ? source : source.name.replace(/\.pdf$/i, "")
  }

  const sourceName = getSourceName(source)
  const hasDocument = Boolean(source)

  return (
    <header
      className={cn(
        "flex h-12.25 items-center justify-between px-2.5 transition-colors duration-200 select-none",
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
        ) : null}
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
          <InstallAppButton />
          <Button
            variant="ghost"
            size="icon-lg"
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {mounted && (theme === "dark" ? <SunIcon className="size-5" /> : <MoonStarsIcon className="size-5" />)}
          </Button>

        {hasDocument && (
          <>
            {onSearch && (
              <Button
                variant="ghost"
                size="icon-lg"
                onClick={onSearch}
                aria-label="Search"
              >
                <MagnifyingGlassIcon className="size-5" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-lg"
              onClick={onToggleSettings}
              aria-label="Settings"
            >
              <GearIcon className="size-5" />
            </Button>
          </>
        )}
      </div>
    </header>
  )
}
