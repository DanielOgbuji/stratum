import * as React from "react"
import {
  DEFAULT_VIEWER_OPTIONS,
  type ViewerOptions,
} from "~/types/engine"
import { db, type DocumentMetadata } from "~/lib/db"

export type ViewerSource = File | string | null

interface StoredFileMeta {
  name: string
  lastModified: number
  size: number
}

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
  const [recentFiles, setRecentFiles] = React.useState<DocumentMetadata[]>([])
  const [libraryFolderHandle, setLibraryFolderHandle] = React.useState<FileSystemDirectoryHandle | null>(null)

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
            setIsSettingsOpen(item.value === true || item.value === "true")
            return
          }
          if (item.key === "library_folder_handle") {
            setLibraryFolderHandle(item.value as FileSystemDirectoryHandle)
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

  const pendingFileHandleRef = React.useRef<FileSystemFileHandle | null>(null)

  const openDocument = React.useCallback((file: File, handle?: FileSystemFileHandle) => {
    pendingFileHandleRef.current = handle ?? null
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
    db.config.delete("last_file").catch((err: Error) => {
      console.error("Failed to delete last file from DB:", err)
    })
  }, [])

  const deleteRecentDocument = React.useCallback(async (id: string) => {
    try {
      await db.documents.delete(id)
      loadRecentFiles()
    } catch (err) {
      console.error("Failed to delete recent document", err)
    }
  }, [loadRecentFiles])

  const storeFileHandle = React.useCallback(async (id: string, handle: FileSystemFileHandle) => {
    try {
      await db.documents.update(id, { fileHandle: handle })
    } catch (err) {
      console.error("Failed to store file handle", err)
    }
  }, [])

  const LIBRARY_FOLDER_NAME = "Stratum Flipbook Library"

  const setupLibraryFolder = React.useCallback(async () => {
    interface WindowWithDirectoryPicker {
      showDirectoryPicker?: (options?: { mode: "readwrite" }) => Promise<FileSystemDirectoryHandle>;
    }
    const win = window as unknown as WindowWithDirectoryPicker
    if (!win.showDirectoryPicker) {
      throw new Error("Directory Picker API not supported by browser")
    }
    try {
      const parentHandle = await win.showDirectoryPicker({ mode: "readwrite" })
      const handle = await parentHandle.getDirectoryHandle(LIBRARY_FOLDER_NAME, { create: true })
      setLibraryFolderHandle(handle)
      await db.config.put({ key: "library_folder_handle", value: handle })
      return true
    } catch (err) {
      console.error("Failed to select library folder:", err)
      return false
    }
  }, [])

  const removeLibraryFolder = React.useCallback(async () => {
    setLibraryFolderHandle(null)
    await db.config.delete("library_folder_handle")
  }, [])

  const openRecentDocument = React.useCallback(async (id: string): Promise<boolean> => {
    try {
      const doc = await db.documents.get(id)
      if (!doc) return false
      
      if (doc.fileData) {
        const file = new File([doc.fileData], doc.name, {
          lastModified: doc.lastOpened
        })
        openDocument(file)
        return true
      }

      if (libraryFolderHandle) {
        try {
          const permission = await libraryFolderHandle.queryPermission({ mode: "readwrite" })
          if (permission === "granted" || (await libraryFolderHandle.requestPermission({ mode: "readwrite" })) === "granted") {
            const fileHandle = await libraryFolderHandle.getFileHandle(`${id}.pdf`)
            const rawFile = await fileHandle.getFile()
            const file = new File([rawFile], doc.name, {
              type: rawFile.type,
              lastModified: rawFile.lastModified,
            })
            openDocument(file, fileHandle)
            return true
          }
        } catch (err) {
          console.error("Failed to get file from library folder handle:", err)
        }
      }

      if (doc.fileHandle) {
        const permission = await doc.fileHandle.queryPermission({ mode: "read" })
        if (permission === "granted" || (await doc.fileHandle.requestPermission({ mode: "read" })) === "granted") {
          const file = await doc.fileHandle.getFile()
          openDocument(file, doc.fileHandle)
          return true
        }
      }

      return false
    } catch (err) {
      console.error("Failed to open recent document", err)
      return false
    }
  }, [openDocument, libraryFolderHandle])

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
    storeFileHandle,
    pendingFileHandleRef,
    libraryFolderHandle,
    setupLibraryFolder,
    removeLibraryFolder,
  }
}
