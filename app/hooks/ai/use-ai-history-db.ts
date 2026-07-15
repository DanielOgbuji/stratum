import {
  loadHistory,
  saveMessage,
  clearSessionHistory,
  loadSessions,
  createSession,
  deleteSession,
  renameSession,
} from "~/lib/ai-history-db"

export {
  loadHistory,
  saveMessage,
  clearSessionHistory,
  loadSessions,
  createSession,
  deleteSession,
  renameSession,
}

export function aiHistoryDb() {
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
