import * as React from "react"
import {
  DEFAULT_VIEWER_OPTIONS,
  type ViewerOptions,
} from "~/types/engine"
import { db, type DocumentMetadata } from "~/lib/db"
import { toast } from "sonner"

export type ViewerSource = File | string | null

interface StoredFileMeta {
  name: string
  lastModified: number
  size: number
}

interface FolderBackedDocMeta {
  id: string
  name: string
  size: number
  pageCount: number
  lastOpened: number
  coverUrl: string
}

const FOLDER_BACKED_DOCS_KEY = "folder_backed_docs"

export function getDocumentStorageStatus(
  doc: DocumentMetadata,
  folderHandle: FileSystemDirectoryHandle | null
): "local" | "in-folder" | "linked" | "unlinked" {
  if (doc.fileData) return "local"
  if (folderHandle) return "in-folder"
  if (doc.fileHandle) return "linked"
  return "unlinked"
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
  const [isLoaded, setIsLoaded] = React.useState(true)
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
          if (item.key === "library_folder_handle") {
            setLibraryFolderHandle(item.value as FileSystemDirectoryHandle)
            return
          }
          if (item.key === "settings_active") {
            setIsSettingsOpen(item.value as boolean)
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
      return !prev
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
    setSettingsOpen(false)
    db.config.delete("last_file").catch((err: Error) => {
      console.error("Failed to delete last file from DB:", err)
    })
  }, [setSettingsOpen])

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

      // Restore previously disconnected docs
      const disconnectedCfg = await db.config.get(FOLDER_BACKED_DOCS_KEY)
      let restoredCount = 0
      if (disconnectedCfg?.value) {
        const docs = disconnectedCfg.value as FolderBackedDocMeta[]
        for (const doc of docs) {
          try {
            await handle.getFileHandle(`${doc.id}.pdf`)
            await db.documents.put(doc as DocumentMetadata)
            restoredCount++
          } catch {
            // File no longer on disk, skip
          }
        }
        await db.config.delete(FOLDER_BACKED_DOCS_KEY)
      }

      // Scan folder for PDFs not yet tracked
      let discoveredCount = 0
      try {
        for await (const [name, entry] of (handle as any).entries()) {
          if (entry.kind !== "file") continue
          if (!name.endsWith(".pdf")) continue
          const fingerprint = name.slice(0, -4)
          const existing = await db.documents.get(fingerprint)
          if (!existing) {
            await db.documents.put({
              id: fingerprint,
              name: fingerprint,
              size: 0,
              pageCount: 0,
              coverUrl: "",
              lastOpened: 0,
            } as DocumentMetadata)
            discoveredCount++
          }
        }
      } catch (scanErr) {
        console.error("Failed to scan library folder:", scanErr)
      }

      // Migrate in-browser blobs to the folder
      let migratedCount = 0
      const allDocs = await db.documents.toArray()
      for (const doc of allDocs) {
        if (!doc.fileData) continue
        try {
          const fileHandle = await handle.getFileHandle(`${doc.id}.pdf`, { create: true })
          const writable = await fileHandle.createWritable()
          await writable.write(doc.fileData)
          await writable.close()
          delete doc.fileData
          await db.documents.put(doc)
          migratedCount++
        } catch (migrateErr) {
          console.error(`Failed to migrate ${doc.name} to folder:`, migrateErr)
        }
      }

      const msgs: string[] = []
      if (restoredCount > 0) msgs.push(`Restored ${restoredCount} document(s)`)
      if (discoveredCount > 0) msgs.push(`Found ${discoveredCount} new document(s)`)
      if (migratedCount > 0) msgs.push(`Migrated ${migratedCount} file(s) to folder`)
      if (msgs.length > 0) toast.success(msgs.join(" · "))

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

    const allDocs = await db.documents.toArray()
    const folderBackedDocs = allDocs.filter(doc => !doc.fileData && !doc.fileHandle)

    if (folderBackedDocs.length > 0) {
      const meta: FolderBackedDocMeta[] = folderBackedDocs.map(doc => ({
        id: doc.id,
        name: doc.name,
        size: doc.size,
        pageCount: doc.pageCount,
        lastOpened: doc.lastOpened,
        coverUrl: doc.coverUrl,
      }))
      await db.config.put({ key: FOLDER_BACKED_DOCS_KEY, value: meta })
      await db.documents.bulkDelete(folderBackedDocs.map(d => d.id))
    }

    await db.config.delete("library_folder_handle")

    toast(`Disconnected. ${folderBackedDocs.length} document(s) removed from library.`, {
      description: "Files remain on disk. Reconnect the folder to restore them.",
    })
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
          if (err instanceof DOMException && err.name === "NotFoundError") {
            toast.error("Library folder not found", {
              description: "The folder may have been moved or deleted. Reconnect it to access your documents.",
            })
            setLibraryFolderHandle(null)
            await db.config.delete("library_folder_handle")
          }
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
