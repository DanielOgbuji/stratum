import Dexie, { type Table } from "dexie"

export interface FileHistory {
  id: string // PDF Fingerprint
  page: number // Last visited page
  name?: string // PDF file name
  updatedAt?: number
}

export interface DocumentMetadata {
  id: string
  name: string
  size: number
  pageCount: number
  lastOpened: number
  coverUrl: string
}

export interface AppConfig {
  key: string
  value: unknown
}

export interface Step {
  page: number
  highlight: string
  explanation: string
}

export interface ChatMessage {
  id?: number
  documentId: string
  sessionId?: string
  role: "user" | "model"
  content: string
  timestamp: number
  model?: string
  keyName?: string
  sources?: { page: number; hasImage: boolean }[]
  steps?: Step[]
}

export interface ChatSession {
  id: string
  documentId: string
  title: string
  createdAt: number
  updatedAt: number
  lastOpenedAt?: number
}

export interface SpeechCache {
  text: string
  audioData: Blob
  updatedAt: number
}

export interface RequestLog {
  id?: number
  timestamp: number
  keyIndex: number
  model: string
  tokens: number
}

export interface TocEmbedding {
  id?: number
  fingerprint: string
  sectionIndex: number
  vector: number[]
  lastUpdated: number
  version: number
}

export interface PageEmbedding {
  id?: number
  fingerprint: string
  pageNumber: number
  chunkIndex: number
  text: string
  vector: number[]
  lastUpdated: number
  version: number
}

class StratumDatabase extends Dexie {
  file!: Table<FileHistory>
  config!: Table<AppConfig>
  chatHistory!: Table<ChatMessage>
  chatSessions!: Table<ChatSession>
  speechCache!: Table<SpeechCache>
  documents!: Table<DocumentMetadata>
  requestLogs!: Table<RequestLog>
  tocEmbeddings!: Table<TocEmbedding>
  pageEmbeddings!: Table<PageEmbedding>

  constructor() {
    super("stratum")
    this.version(2).stores({
      file: "id, page",
      config: "key",
      chatHistory: "++id, documentId, sessionId",
      chatSessions: "id, documentId, lastOpenedAt",
      speechCache: "text",
      documents: "id, lastOpened",
      requestLogs: "++id, timestamp, keyIndex",
      tocEmbeddings: "++id, fingerprint, sectionIndex, version",
    })
    this.version(3).stores({
      pageEmbeddings: "++id, fingerprint, pageNumber, version",
    })
  }
}

const MAX_SPEECH_CACHE = 500
const MAX_MESSAGES_PER_SESSION = 200
const MAX_DOCUMENTS_COUNT = 10

async function evictOldDocuments(): Promise<void> {
  const allDocs = await db.documents.toArray()
  if (allDocs.length === 0) return
  allDocs.sort((a, b) => a.lastOpened - b.lastOpened)
  if (allDocs.length > MAX_DOCUMENTS_COUNT) {
    const excess = allDocs.length - MAX_DOCUMENTS_COUNT
    const keysToDelete = allDocs.slice(0, excess).map(d => d.id)
    if (keysToDelete.length > 0) {
      await db.documents.bulkDelete(keysToDelete)
      const { deleteFromOpfs } = await import("~/lib/opfs")
      await Promise.all(keysToDelete.map((id) => deleteFromOpfs(id)))
    }
  }
}

async function evictSpeechCacheEntries(): Promise<void> {
  const speechCount = await db.speechCache.count()
  if (speechCount <= MAX_SPEECH_CACHE) return
  const allSpeech = await db.speechCache.toArray()
  allSpeech.sort((a, b) => (a.updatedAt ?? 0) - (b.updatedAt ?? 0))
  const excess = allSpeech.length - MAX_SPEECH_CACHE
  const keysToDelete = allSpeech.slice(0, excess).map((s) => s.text)
  if (keysToDelete.length > 0) await db.speechCache.bulkDelete(keysToDelete)
}

async function evictOldChatMessages(): Promise<void> {
  const sessionIds = await db.chatSessions.toCollection().primaryKeys()
  for (const sid of sessionIds) {
    const msgs = await db.chatHistory.where("sessionId").equals(sid as string).toArray()
    if (msgs.length <= MAX_MESSAGES_PER_SESSION) continue
    msgs.sort((a, b) => a.timestamp - b.timestamp)
    const excess = msgs.length - MAX_MESSAGES_PER_SESSION
    const ids: number[] = []
    for (const m of msgs.slice(0, excess)) {
      if (m.id !== undefined) ids.push(m.id)
    }
    await db.chatHistory.bulkDelete(ids)
  }
}

async function evictOldRequestLogs(): Promise<void> {
  const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000
  await db.requestLogs.where("timestamp").below(oneDayAgo).delete()
}

async function evictOrphanedTocEmbeddings(): Promise<void> {
  const validDocIds = (await db.documents.toArray()).map((d) => d.id)
  if (validDocIds.length === 0) return
  const orphaned = await db.tocEmbeddings.where("fingerprint").noneOf(validDocIds).toArray()
  if (orphaned.length === 0) return
  const orphanIds: number[] = []
  for (const e of orphaned) {
    if (e.id !== undefined) orphanIds.push(e.id)
  }
  await db.tocEmbeddings.bulkDelete(orphanIds)
}

async function evictOrphanedPageEmbeddings(): Promise<void> {
  const validDocIds = (await db.documents.toArray()).map((d) => d.id)
  if (validDocIds.length === 0) return
  const orphaned = await db.pageEmbeddings.where("fingerprint").noneOf(validDocIds).toArray()
  if (orphaned.length === 0) return
  const orphanIds: number[] = []
  for (const e of orphaned) {
    if (e.id !== undefined) orphanIds.push(e.id)
  }
  await db.pageEmbeddings.bulkDelete(orphanIds)
}

export async function evictStaleData(): Promise<void> {
  try {
    await evictOldDocuments()
    await evictSpeechCacheEntries()
    await evictOldChatMessages()
    await evictOldRequestLogs()
    await evictOrphanedTocEmbeddings()
    await evictOrphanedPageEmbeddings()
  } catch (error) {
    if (error instanceof DOMException && error.name === "QuotaExceededError") {
      console.warn("IndexedDB quota exceeded; evicting aggressively")
      await db.speechCache.clear()
    }
  }
}

export async function deleteDocumentData(id: string): Promise<void> {
  await db.transaction("rw", [db.documents, db.file, db.tocEmbeddings, db.pageEmbeddings, db.chatHistory, db.chatSessions], async () => {
    await db.documents.delete(id)
    await db.file.delete(id)
    await db.tocEmbeddings.where("fingerprint").equals(id).delete()
    await db.pageEmbeddings.where("fingerprint").equals(id).delete()
    await db.chatHistory.where("documentId").equals(id).delete()
    await db.chatSessions.where("documentId").equals(id).delete()
  })
}

export const db = new StratumDatabase()

