import * as React from "react"
import { useTheme } from "next-themes"
import type { ViewerSource } from "~/hooks/use-viewer-session"

interface UseViewerHeaderParams {
  source: ViewerSource
}

function getSourceName(source: ViewerSource) {
  if (!source) {
    return ""
  }

  return typeof source === "string" ? source : source.name
}

export function useViewerHeader({ source }: UseViewerHeaderParams) {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  const toggleTheme = React.useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark")
  }, [theme, setTheme])

  return {
    sourceName: getSourceName(source),
    hasDocument: Boolean(source),
    isThemeMounted: mounted,
    isDarkTheme: theme === "dark",
    toggleTheme,
  }
}
