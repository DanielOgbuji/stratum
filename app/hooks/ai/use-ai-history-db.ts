import { useCallback } from "react"
import { db, type ChatMessage, type ChatSession, type Step } from "~/lib/db"

export function useAiHistoryDb() {
  // Load message logs from IndexedDB for a session ID
  const loadHistory = useCallback(async (sessionId: string): Promise<ChatMessage[]> => {
    if (!sessionId) return []
    try {
      return await db.chatHistory
        .where("sessionId")
        .equals(sessionId)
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
      sessionId: string,
      role: "user" | "model",
      content: string,
      model?: string,
      keyName?: string,
      sources?: { page: number; hasImage: boolean }[],
      steps?: Step[]
    ): Promise<ChatMessage> => {
      const message: ChatMessage = {
        documentId,
        sessionId,
        role,
        content,
        timestamp: Date.now(),
        model,
        keyName,
        sources,
        steps,
      }

      try {
        const id = await db.chatHistory.add(message)
        // Touch session updatedAt
        await db.chatSessions.update(sessionId, { updatedAt: Date.now() })
        return { ...message, id }
      } catch (error) {
        console.error("Failed to save chat message:", error)
        return message
      }
    },
    []
  )

  // Clear all message logs for a session ID
  const clearSessionHistory = useCallback(async (sessionId: string): Promise<void> => {
    if (!sessionId) return
    try {
      const records = await db.chatHistory.where("sessionId").equals(sessionId).toArray()
      const ids = records.map((r) => r.id).filter((id): id is number => id !== undefined)
      if (ids.length > 0) {
        await db.chatHistory.bulkDelete(ids)
      }
      await db.chatSessions.update(sessionId, { updatedAt: Date.now() })
    } catch (error) {
      console.error("Failed to clear session history:", error)
    }
  }, [])

  // Load all sessions for a document fingerprint
  const loadSessions = useCallback(async (documentId: string): Promise<ChatSession[]> => {
    if (!documentId) return []
    try {
      return await db.chatSessions
        .where("documentId")
        .equals(documentId)
        .reverse()
        .sortBy("updatedAt")
    } catch (error) {
      console.error("Failed to load chat sessions:", error)
      return []
    }
  }, [])

  // Create a new chat session in IndexedDB
  const createSession = useCallback(
    async (documentId: string, title: string, customId?: string): Promise<ChatSession> => {
      const id = customId || (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).substring(2, 6))
      const session: ChatSession = {
        id,
        documentId,
        title,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      try {
        await db.chatSessions.add(session)
        return session
      } catch (error) {
        console.error("Failed to create chat session:", error)
        return session
      }
    },
    []
  )

  // Delete a chat session and all its messages
  const deleteSession = useCallback(async (sessionId: string): Promise<void> => {
    if (!sessionId) return
    try {
      await db.chatSessions.delete(sessionId)
      const records = await db.chatHistory.where("sessionId").equals(sessionId).toArray()
      const ids = records.map((r) => r.id).filter((id): id is number => id !== undefined)
      if (ids.length > 0) {
        await db.chatHistory.bulkDelete(ids)
      }
    } catch (error) {
      console.error("Failed to delete chat session:", error)
    }
  }, [])

  // Rename a chat session
  const renameSession = useCallback(async (sessionId: string, title: string): Promise<void> => {
    if (!sessionId || !title.trim()) return
    try {
      await db.chatSessions.update(sessionId, { title, updatedAt: Date.now() })
    } catch (error) {
      console.error("Failed to rename chat session:", error)
    }
  }, [])

  return {
    loadHistory,
    saveMessage,
    clearSessionHistory,
    loadSessions,
    createSession,
    deleteSession,
    renameSession,
  }
}
