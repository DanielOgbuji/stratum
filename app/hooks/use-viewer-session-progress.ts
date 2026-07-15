import { useRef, useCallback, useEffect } from "react"
import { db } from "~/lib/db"

/**
 * Custom hook to manage saving and loading viewer progress (page number)
 * using Dexie.js (IndexedDB) with debouncing to optimize performance.
 */
export const PROGRESS_SAVE_DEBOUNCE_MS = 500

interface ViewerSessionProgressResult {
  loadProgress: (fingerprint: string | undefined | null) => Promise<number | null>
  saveProgress: (fingerprint: string | undefined | null, page: number) => void
}

export function useViewerSessionProgress(): ViewerSessionProgressResult {
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Cleanup active timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }
    }
  }, [])

  /**
   * Load the saved page progress for a specific PDF fingerprint.
   */
  const loadProgress = useCallback(
    async (fingerprint: string | undefined | null): Promise<number | null> => {
      if (!fingerprint) return null
      try {
        const record = await db.file.get(fingerprint)
        return record ? record.page : null
      } catch (error) {
        console.error("Failed to load page progress:", error)
        return null
      }
    },
    []
  )

  /**
   * Save the current page progress to IndexedDB.
   * Debounces the database put write by 500ms to avoid thrashing during rapid page turning.
   */
  const saveProgress = useCallback(
    (fingerprint: string | undefined | null, page: number) => {
      if (!fingerprint) return

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }

      debounceTimerRef.current = setTimeout(() => {
        db.file
          .put({
            id: fingerprint,
            page,
            updatedAt: Date.now(),
          })
          .catch((error: Error) => {
            console.error("Failed to save page progress:", error)
          })
      }, PROGRESS_SAVE_DEBOUNCE_MS)
    },
    []
  )

  return { loadProgress, saveProgress }
}
