import * as React from "react"
import {
  DEFAULT_VIEWER_OPTIONS,
  type ViewerOptions,
} from "~/types/engine"
import { db } from "~/lib/db"

function saveConfig(key: string, value: unknown) {
  db.config.put({ key, value }).catch((error: Error) => {
    console.error(`Failed to save config key ${key} to DB:`, error)
  })
}

export function useViewerConfig() {
  const [options, setOptions] = React.useState<ViewerOptions>(
    DEFAULT_VIEWER_OPTIONS
  )
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false)
  const [isLoaded, setIsLoaded] = React.useState(true)
  const [userName, setUserName_] = React.useState("")
  const [onboardingComplete, setOnboardingComplete_] = React.useState(false)
  const savedPageModeRef = React.useRef<string | null>(null)

  React.useEffect(() => {
    db.config
      .toArray()
      .then((configs) => {
        const restoredOptions: Partial<ViewerOptions> = {}

        for (const item of configs) {
          if (item.key === "settings_active") {
            setIsSettingsOpen(item.value as boolean)
            continue
          }
          if (item.key === "user_name") {
            setUserName_(item.value as string)
            continue
          }
          if (item.key === "onboarding_complete") {
            setOnboardingComplete_(item.value as boolean)
            continue
          }

          const key = item.key as keyof ViewerOptions
          restoredOptions[key] = item.value as never
        }

        setOptions((prev) => ({ ...prev, ...restoredOptions }))
        setIsLoaded(true)
      })
      .catch((error: Error) => {
        console.error("Dexie database restore failed:", error)
        setIsLoaded(true)
      })
  }, [])

  const updateOptions = React.useCallback(
    (newOptions: Partial<ViewerOptions>) => {
      setOptions((prev) => {
        const updated = { ...prev, ...newOptions }

        for (const [key, value] of Object.entries(newOptions)) {
          saveConfig(key, value)
        }

        return updated
      })
    },
    []
  )

  React.useEffect(() => {
    if (typeof window === "undefined") return

    const mql = window.matchMedia("(orientation: portrait)")

    const handler = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches) {
        savedPageModeRef.current = options.pageMode
        updateOptions({ pageMode: "single" })
      } else if (savedPageModeRef.current !== null) {
        updateOptions({ pageMode: savedPageModeRef.current })
        savedPageModeRef.current = null
      }
    }

    mql.addEventListener("change", handler)
    return () => mql.removeEventListener("change", handler)
  }, [options.pageMode, updateOptions])

  const setSettingsOpen = React.useCallback((isOpen: boolean) => {
    setIsSettingsOpen(isOpen)
    saveConfig("settings_active", isOpen)
  }, [])

  const toggleSettings = React.useCallback(() => {
    setIsSettingsOpen((prev) => {
      return !prev
    })
  }, [])

  const setUserName = React.useCallback((name: string) => {
    setUserName_(name)
    saveConfig("user_name", name)
  }, [])

  const setOnboardingComplete = React.useCallback((val: boolean) => {
    setOnboardingComplete_(val)
    saveConfig("onboarding_complete", val)
  }, [])

  return {
    options,
    updateOptions,
    isSettingsOpen,
    setSettingsOpen,
    toggleSettings,
    userName,
    setUserName,
    onboardingComplete,
    setOnboardingComplete,
    isLoaded,
  }
}
