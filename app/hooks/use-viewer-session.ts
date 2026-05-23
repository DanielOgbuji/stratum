import * as React from "react"
import {
  DEFAULT_VIEWER_OPTIONS,
  type ViewerOptions,
} from "~/hooks/use-stratum-viewer"
import { db } from "~/lib/db"

export type ViewerSource = File | string | null

function saveConfig(key: string, value: unknown) {
  db.config.put({ key, value }).catch((err: Error) => {
    console.error(`Failed to save config key ${key} to DB:`, err)
  })
}

export function useViewerSession() {
  const [pdfSource, setPdfSource] = React.useState<ViewerSource>(null)
  const [options, setOptions] = React.useState<ViewerOptions>(
    DEFAULT_VIEWER_OPTIONS
  )
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false)
  const [isLoaded, setIsLoaded] = React.useState(false)

  React.useEffect(() => {
    db.config
      .toArray()
      .then((configs) => {
        const restoredOptions: Partial<ViewerOptions> = {}
        let restoredFile: File | null = null

        configs.forEach((item) => {
          if (item.key === "settings_active") {
            setIsSettingsOpen(item.value === true || item.value === "true")
            return
          }

          if (item.key === "last_file" && item.value instanceof Blob) {
            restoredFile = item.value as File
            return
          }

          const key = item.key as keyof ViewerOptions
          restoredOptions[key] = item.value as never
        })

        setOptions((prev) => ({ ...prev, ...restoredOptions }))

        if (restoredFile) {
          setPdfSource(restoredFile)
        }

        setIsLoaded(true)
      })
      .catch((err: Error) => {
        console.error("Dexie database restore failed:", err)
        setIsLoaded(true)
      })
  }, [])

  const updateOptions = React.useCallback(
    (newOptions: Partial<ViewerOptions>) => {
      setOptions((prev) => {
        const updated = { ...prev, ...newOptions }

        Object.entries(newOptions).forEach(([key, value]) => {
          saveConfig(key, value)
        })

        return updated
      })
    },
    []
  )

  const setSettingsOpen = React.useCallback((isOpen: boolean) => {
    setIsSettingsOpen(isOpen)
    saveConfig("settings_active", isOpen)
  }, [])

  const toggleSettings = React.useCallback(() => {
    setIsSettingsOpen((prev) => {
      const next = !prev
      saveConfig("settings_active", next)
      return next
    })
  }, [])

  const openDocument = React.useCallback((file: File) => {
    setPdfSource(file)
    saveConfig("last_file", file)
  }, [])

  const closeDocument = React.useCallback(() => {
    setPdfSource(null)
    db.config.delete("last_file").catch((err: Error) => {
      console.error("Failed to delete last file from DB:", err)
    })
  }, [])

  return {
    isLoaded,
    pdfSource,
    options,
    isSettingsOpen,
    updateOptions,
    setSettingsOpen,
    toggleSettings,
    openDocument,
    closeDocument,
  }
}
