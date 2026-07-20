import * as React from "react"
import { db, deleteDocumentData, type DocumentMetadata } from "~/lib/db"
import { readFromOpfs, deleteFromOpfs } from "~/lib/opfs"
export type ViewerSource = File | string | null

function saveConfig(key: string, value: unknown) {
  db.config.put({ key, value }).catch((error: Error) => {
    console.error(`Failed to save config key ${key} to DB:`, error)
  })
}

interface StoredFileMeta {
  name: string
  lastModified: number
  size: number
}

export function useViewerDocuments() {
  const [pdfSource, setPdfSource] = React.useState<ViewerSource>(null)
  const [recentFiles, setRecentFiles] = React.useState<DocumentMetadata[]>([])
  const [isRestoring, setIsRestoring] = React.useState(true)
  const restoredRef = React.useRef(false)

  const loadRecentFiles = React.useCallback(() => {
    db.documents.toArray().then((docs) => {
      docs.sort((a, b) => b.lastOpened - a.lastOpened)
      setRecentFiles(docs)
    }).catch((error: Error) => {
      console.error("Failed to load recent files:", error)
    })
  }, [])

  React.useEffect(() => {
    loadRecentFiles()
  }, [loadRecentFiles, pdfSource])

  React.useEffect(() => {
    if (pdfSource || restoredRef.current) return
    restoredRef.current = true

    void (async () => {
      try {
        const lastFile = await db.config.get("last_file")
        if (!lastFile?.value) {
          setIsRestoring(false)
          return
        }

        const docs = await db.documents.toArray()
        if (docs.length === 0) {
          setIsRestoring(false)
          return
        }

        docs.sort((a, b) => b.lastOpened - a.lastOpened)
        const mostRecent = docs[0]

        const file = await readFromOpfs(mostRecent.id, mostRecent.name)
        if (!file) {
          await db.config.delete("last_file")
          setIsRestoring(false)
          return
        }

        setPdfSource(file)
        setIsRestoring(false)
      } catch (error) {
        console.error("Failed to restore last document:", error)
        setIsRestoring(false)
      }
    })()
  }, [pdfSource])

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
    db.config.delete("last_file").catch((error: Error) => {
      console.error("Failed to delete last file from DB:", error)
    })
  }, [])

  const deleteRecentDocument = React.useCallback(async (id: string) => {
    try {
      await deleteFromOpfs(id)
      await deleteDocumentData(id)
      loadRecentFiles()
    } catch (error) {
      console.error("Failed to delete recent document", error)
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
    } catch (error) {
      console.error("Failed to open recent document", error)
      return false
    }
  }, [openDocument])

  return {
    pdfSource,
    setPdfSource,
    recentFiles,
    isRestoring,
    loadRecentFiles,
    openDocument,
    closeDocument,
    deleteRecentDocument,
    openRecentDocument,
  }
}
