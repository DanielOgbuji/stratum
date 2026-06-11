import { useState, useEffect, useCallback, useRef } from "react"
import type { ChatSession } from "~/lib/db"
import { db } from "~/lib/db"
import { useAiHistoryDb } from "~/hooks/ai/use-ai-history-db"

interface UseChatSessionsProps {
  documentFingerprint: string | null
  messages: any[]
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

  const {
    loadSessions,
    createSession,
    deleteSession,
    renameSession,
  } = useAiHistoryDb()

  const createNewSession = useCallback(async () => {
    if (!documentFingerprint) return

    // If the current chat session has not been used, don't create a new one
    if (messages.length <= 1 && currentSessionId) {
      return
    }

    const title = `Chat Session ${sessions.length + 1}`
    const newSess = await createSession(documentFingerprint, title)
    setSessions((prev) => [newSess, ...prev])
    setCurrentSessionId(newSess.id)
    onSessionChange?.()
  }, [documentFingerprint, sessions.length, messages.length, currentSessionId, createSession, onSessionChange])

  const switchSession = useCallback((sessionId: string) => {
    setCurrentSessionId(sessionId)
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
            createSession(documentFingerprint, "Chat Session 1").then((newSess) => {
              setSessions([newSess])
              setCurrentSessionId(newSess.id)
            })
          }
        }
      }
      return nextSessions
    })
    onSessionChange?.()
  }, [currentSessionId, deleteSession, documentFingerprint, createSession, onSessionChange])

  const renameSessionHandler = useCallback(async (sessionId: string, title: string) => {
    if (!title.trim()) return
    await renameSession(sessionId, title)
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, title, updatedAt: Date.now() } : s))
    )
  }, [renameSession])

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
      const migrationKey = `chat_session_migration_${documentFingerprint}`
      const migrationDone = await db.config.get(migrationKey)
      if (!migrationDone) {
        try {
          const legacyRecords = await db.chatHistory
            .where("documentId")
            .equals(documentFingerprint)
            .toArray()
          const unassigned = legacyRecords.filter((m) => !m.sessionId)
          if (unassigned.length > 0) {
            for (const msg of unassigned) {
              if (msg.id !== undefined) {
                await db.chatHistory.update(msg.id, { sessionId: documentFingerprint })
              }
            }
          }
        } catch (err) {
          console.error("Migration failed:", err)
        }
        await db.config.put({ key: migrationKey, value: true })
      }

      let existingSessions = await loadSessions(documentFingerprint)

      // Clean up empty duplicate "Chat Session 1" sessions that may exist in DB
      const defaultTitle = "Chat Session 1"
      const defaultSessions = existingSessions.filter((s) => s.title === defaultTitle)
      if (defaultSessions.length > 1) {
        let hasKeptDefault = false
        for (const sess of existingSessions) {
          if (sess.title === defaultTitle) {
            const msgCount = await db.chatHistory.where("sessionId").equals(sess.id).count()
            const isOfficial = sess.id === documentFingerprint
            if (isOfficial || msgCount > 0 || !hasKeptDefault) {
              hasKeptDefault = true
            } else {
              await deleteSession(sess.id)
            }
          }
        }
        existingSessions = await loadSessions(documentFingerprint)
      }

      let activeSession: ChatSession
      if (existingSessions.length === 0) {
        activeSession = await createSession(documentFingerprint, defaultTitle, documentFingerprint)
        setSessions([activeSession])
      } else {
        activeSession = existingSessions[0]
        setSessions(existingSessions)
      }
      setCurrentSessionId(activeSession.id)
    }

    initSessions()
  }, [documentFingerprint, loadSessions, createSession, deleteSession])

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
