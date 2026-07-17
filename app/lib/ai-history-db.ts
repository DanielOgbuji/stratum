import { db, type ChatMessage, type ChatSession, type Step } from "~/lib/db"
import type { VisualizationItem } from "~/components/viewer/ai/ai-chat-types"

export interface SaveMessageParams {
  documentId: string
  sessionId: string
  role: "user" | "model"
  content: string
  model?: string
  keyName?: string
  sources?: { page: number; hasImage: boolean }[]
  steps?: Step[]
  visualizations?: VisualizationItem[]
}

export async function loadHistory(sessionId: string): Promise<ChatMessage[]> {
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
}

export async function saveMessage({
  documentId,
  sessionId,
  role,
  content,
  model,
  keyName,
  sources,
  steps,
  visualizations,
}: SaveMessageParams): Promise<ChatMessage> {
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
    visualizations,
  }

  try {
    const id = await db.chatHistory.add(message) as number
    await db.chatSessions.update(sessionId, { updatedAt: Date.now() })
    return { ...message, id }
  } catch (error) {
    console.error("Failed to save chat message:", error)
    return message
  }
}

export async function clearSessionHistory(sessionId: string): Promise<void> {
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
}

export async function loadSessions(documentId: string): Promise<ChatSession[]> {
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
}

export async function createSession(
  documentId: string,
  title: string,
  customId?: string
): Promise<ChatSession> {
  // eslint-disable-next-line sonarjs/pseudo-random -- non-security: session ID fallback when crypto.randomUUID unavailable
  const id = customId ?? (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 6))
  const session: ChatSession = {
    id,
    documentId,
    title,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    lastOpenedAt: Date.now(),
  }

  try {
    await db.chatSessions.add(session)
  } catch (error) {
    console.error("Failed to create chat session:", error)
  }

  return session
}

export async function deleteSession(sessionId: string): Promise<void> {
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
}

export async function renameSession(sessionId: string, title: string): Promise<void> {
  if (!sessionId || !title.trim()) return
  try {
    await db.chatSessions.update(sessionId, { title, updatedAt: Date.now() })
  } catch (error) {
    console.error("Failed to rename chat session:", error)
  }
}

export async function touchSessionLastOpened(sessionId: string): Promise<void> {
  if (!sessionId) return
  try {
    await db.chatSessions.update(sessionId, { lastOpenedAt: Date.now() })
  } catch (error) {
    console.error("Failed to update session lastOpenedAt:", error)
  }
}
