import { useCallback } from "react"
import { db, type ChatMessage } from "~/lib/db"

export function useAiHistoryDb() {
  // Load message logs from IndexedDB for a document fingerprint
  const loadHistory = useCallback(async (documentId: string): Promise<ChatMessage[]> => {
    if (!documentId) return []
    try {
      return await db.chatHistory
        .where("documentId")
        .equals(documentId)
        .sortBy("timestamp")
    } catch (error) {
      console.error("Failed to load chat history:", error)
      return []
    }
  }, [])

  // Save a new message log to IndexedDB
  const saveMessage = useCallback(
    async (
      documentId: string,
      role: "user" | "model",
      content: string,
      model?: string,
      keyName?: string
    ): Promise<ChatMessage> => {
      const message: ChatMessage = {
        documentId,
        role,
        content,
        timestamp: Date.now(),
        model,
        keyName,
      }

      try {
        const id = await db.chatHistory.add(message)
        return { ...message, id }
      } catch (error) {
        console.error("Failed to save chat message:", error)
        return message
      }
    },
    []
  )

  // Clear all message logs for a document fingerprint
  const clearHistory = useCallback(async (documentId: string): Promise<void> => {
    if (!documentId) return
    try {
      const records = await db.chatHistory.where("documentId").equals(documentId).toArray()
      const ids = records.map((r) => r.id).filter((id): id is number => id !== undefined)
      if (ids.length > 0) {
        await db.chatHistory.bulkDelete(ids)
      }
    } catch (error) {
      console.error("Failed to clear chat history:", error)
    }
  }, [])

  return {
    loadHistory,
    saveMessage,
    clearHistory,
  }
}
