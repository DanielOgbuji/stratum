import * as React from "react"
import {
  DEFAULT_VIEWER_OPTIONS,
  type ViewerOptions,
} from "~/types/engine"
import { db, type DocumentMetadata } from "~/lib/db"
import { readFromOpfs, deleteFromOpfs } from "~/lib/opfs"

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
  const [isLoaded, setIsLoaded] = React.useState(true)
  const [recentFiles, setRecentFiles] = React.useState<DocumentMetadata[]>([])
  const [userName, setUserName_] = React.useState("")
  const [onboardingComplete, setOnboardingComplete_] = React.useState(false)
  const savedPageModeRef = React.useRef<string | null>(null)

  const loadRecentFiles = React.useCallback(() => {
    db.documents.toArray().then((docs) => {
      docs.sort((a, b) => b.lastOpened - a.lastOpened)
      setRecentFiles(docs)
    }).catch((err: Error) => {
      console.error("Failed to load recent files:", err)
    })
  }, [])

  React.useEffect(() => {
    loadRecentFiles()
  }, [loadRecentFiles, pdfSource])

  React.useEffect(() => {
    db.config
      .toArray()
      .then((configs) => {
        const restoredOptions: Partial<ViewerOptions> = {}

        configs.forEach((item) => {
          if (item.key === "settings_active") {
            setIsSettingsOpen(item.value as boolean)
            return
          }
          if (item.key === "user_name") {
            setUserName_(item.value as string)
            return
          }
          if (item.key === "onboarding_complete") {
            setOnboardingComplete_(item.value as boolean)
            return
          }

          const key = item.key as keyof ViewerOptions
          restoredOptions[key] = item.value as never
        })

        setOptions((prev) => ({ ...prev, ...restoredOptions }))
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

  React.useEffect(() => {
    if (globalThis.window === undefined) return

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

interface StoredFileMeta {
  name: string
  lastModified: number
  size: number
}

  const openDocument = React.useCallback((file: File) => {
    setPdfSource(file)
    const meta: StoredFileMeta = {
      name: file.name,
      lastModified: file.lastModified,
      size: file.size,
    }
    saveConfig("last_file", meta)
  }, [])

  const closeDocument = React.useCallback(() => {
    setPdfSource(null)
    setSettingsOpen(false)
    db.config.delete("last_file").catch((err: Error) => {
      console.error("Failed to delete last file from DB:", err)
    })
  }, [setSettingsOpen])

  const setUserName = React.useCallback((name: string) => {
    setUserName_(name)
    saveConfig("user_name", name)
  }, [])

  const setOnboardingComplete = React.useCallback((val: boolean) => {
    setOnboardingComplete_(val)
    saveConfig("onboarding_complete", val)
  }, [])

  const deleteRecentDocument = React.useCallback(async (id: string) => {
    try {
      await deleteFromOpfs(id)
      await db.documents.delete(id)
      loadRecentFiles()
    } catch (err) {
      console.error("Failed to delete recent document", err)
    }
  }, [loadRecentFiles])

  const openRecentDocument = React.useCallback(async (id: string): Promise<boolean> => {
    try {
      const doc = await db.documents.get(id)
      if (!doc) return false

      const file = await readFromOpfs(id, doc.name)
      if (!file) return false

      openDocument(file)
      return true
    } catch (err) {
      console.error("Failed to open recent document", err)
      return false
    }
  }, [openDocument])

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
    recentFiles,
    deleteRecentDocument,
    openRecentDocument,
    userName,
    setUserName,
    onboardingComplete,
    setOnboardingComplete,
  }
}
