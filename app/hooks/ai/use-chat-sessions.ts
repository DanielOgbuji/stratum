import { useState, useEffect, useCallback, useRef } from "react"
import type { ChatSession } from "~/lib/db"
import { db } from "~/lib/db"
import {
  loadSessions,
  createSession,
  deleteSession,
  renameSession,
  touchSessionLastOpened,
} from "~/lib/ai-history-db"

async function migrateLegacyChatLogs(documentFingerprint: string): Promise<void> {
  const migrationKey = `chat_session_migration_${documentFingerprint}`
  const migrationDone = await db.config.get(migrationKey)
  if (migrationDone) return

  try {
    const legacyRecords = await db.chatHistory
      .where("documentId")
      .equals(documentFingerprint)
      .toArray()
    const unassigned = legacyRecords.filter((m) => !m.sessionId)
    for (const msg of unassigned) {
      if (msg.id !== undefined) {
        await db.chatHistory.update(msg.id, { sessionId: documentFingerprint })
      }
    }
  } catch (error) {
    console.error("Migration failed:", error)
  }
  await db.config.put({ key: migrationKey, value: true })
}

async function cleanupDuplicateDefaultSessions(
  sessions: ChatSession[],
  documentFingerprint: string
): Promise<ChatSession[]> {
  const defaultTitle = "Chat Session 1"
  const defaultSessions = sessions.filter((s) => s.title === defaultTitle)
  if (defaultSessions.length <= 1) return sessions

  let hasKeptDefault = false
  for (const sess of sessions) {
    if (sess.title !== defaultTitle) continue
    const msgCount = await db.chatHistory.where("sessionId").equals(sess.id).count()
    const isOfficial = sess.id === documentFingerprint
    if (isOfficial || msgCount > 0 || !hasKeptDefault) {
      hasKeptDefault = true
    } else {
      await deleteSession(sess.id)
    }
  }
  return loadSessions(documentFingerprint)
}

async function pickLastOpenedSession(
  sessions: ChatSession[],
  documentFingerprint: string
): Promise<ChatSession> {
  if (sessions.length === 0) return createSession(documentFingerprint, "Chat Session 1", documentFingerprint)
  let best = sessions[0]
  let bestTime = best.lastOpenedAt ?? best.updatedAt
  for (let i = 1; i < sessions.length; i++) {
    const t = sessions[i].lastOpenedAt ?? sessions[i].updatedAt
    if (t > bestTime) { best = sessions[i]; bestTime = t }
  }
  return best
}

interface UseChatSessionsProps {
  documentFingerprint: string | null
  messages: unknown[] | (() => unknown[])
  onSessionChange?: () => void
}

export function useChatSessions({
  documentFingerprint,
  messages,
  onSessionChange,
}: UseChatSessionsProps) {

  const [sessions, setSessions] = useState<ChatSession[]>([])

  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const hasInitializedRef = useRef<string | null>(null)

  const createNewSession = useCallback(async () => {
    if (!documentFingerprint) return

    const messagesArray = typeof messages === "function" ? messages() : messages
    // If the current chat session has not been used, don't create a new one
    if (messagesArray.length <= 1 && currentSessionId) {
      return
    }

    const title = `Chat Session ${sessions.length + 1}`
    const newSess = await createSession(documentFingerprint, title)
    setSessions((prev) => [newSess, ...prev])
    setCurrentSessionId(newSess.id)
    onSessionChange?.()
  }, [documentFingerprint, sessions.length, messages, currentSessionId, onSessionChange])

  const switchSession = useCallback((sessionId: string) => {
    setCurrentSessionId(sessionId)
    void touchSessionLastOpened(sessionId)
    onSessionChange?.()
  }, [onSessionChange])

  const deleteSessionHandler = useCallback(async (sessionId: string) => {
    await deleteSession(sessionId)
    setSessions((prev) => {
      const nextSessions = prev.filter((s) => s.id !== sessionId)
      if (currentSessionId === sessionId) {
        if (nextSessions.length > 0) {
          setCurrentSessionId(nextSessions[0].id)
        } else {
          if (documentFingerprint) {
            void createSession(documentFingerprint, "Chat Session 1").then((newSess) => {
              setSessions([newSess])
              setCurrentSessionId(newSess.id)
            })
          }
        }
      }
      return nextSessions
    })
    onSessionChange?.()
  }, [currentSessionId, documentFingerprint, onSessionChange])

  const renameSessionHandler = useCallback(async (sessionId: string, title: string) => {
    if (!title.trim()) return
    await renameSession(sessionId, title)
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, title, updatedAt: Date.now() } : s))
    )
  }, [])

  // Load sessions and migrate legacy chat logs
   
  useEffect(() => {
    if (!documentFingerprint) {
      setSessions([])
      setCurrentSessionId(null)
      hasInitializedRef.current = null
      return
    }

    if (hasInitializedRef.current === documentFingerprint) {
      return
    }
    hasInitializedRef.current = documentFingerprint

    const initSessions = async () => {
      await migrateLegacyChatLogs(documentFingerprint)

      let existingSessions = await loadSessions(documentFingerprint)
      existingSessions = await cleanupDuplicateDefaultSessions(existingSessions, documentFingerprint)

      const activeSession = await pickLastOpenedSession(existingSessions, documentFingerprint)
      setSessions(existingSessions.length > 0 ? existingSessions : [activeSession])
      setCurrentSessionId(activeSession.id)
      void touchSessionLastOpened(activeSession.id)
    }

    void initSessions()
  }, [documentFingerprint])
   

  return {
    sessions,
    currentSessionId,
    setCurrentSessionId,
    createNewSession,
    switchSession,
    deleteSessionHandler,
    renameSessionHandler,
  }
}
