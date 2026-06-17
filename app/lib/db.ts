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
  fileData?: Blob
  fileHandle?: FileSystemFileHandle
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

class StratumDatabase extends Dexie {
  file!: Table<FileHistory>
  config!: Table<AppConfig>
  chatHistory!: Table<ChatMessage>
  chatSessions!: Table<ChatSession>
  speechCache!: Table<SpeechCache>
  documents!: Table<DocumentMetadata>
  requestLogs!: Table<RequestLog>
  tocEmbeddings!: Table<TocEmbedding>

  constructor() {
    super("stratum")
    this.version(3).stores({
      file: "id, page",
      config: "key",
      chatHistory: "++id, documentId, sessionId",
      chatSessions: "id, documentId",
      vectorCache: null,
      speechCache: "text",
      documents: "id, lastOpened",
      requestLogs: "++id, timestamp, keyIndex",
      tocEmbeddings: "++id, fingerprint, sectionIndex, version",
    })
  }
}

const MAX_SPEECH_CACHE = 500
const MAX_MESSAGES_PER_SESSION = 200
const MAX_DOCUMENTS_COUNT = 10
const MAX_DOCUMENTS_BLOB_BYTES = 500 * 1024 * 1024 // 500MB

export async function evictStaleData(): Promise<void> {
  try {
    // Evict old documents
    const allDocs = await db.documents.toArray()
    if (allDocs.length > 0) {
      allDocs.sort((a, b) => a.lastOpened - b.lastOpened)

      // 1. Count eviction (max 10 total records)
      if (allDocs.length > MAX_DOCUMENTS_COUNT) {
        const excess = allDocs.length - MAX_DOCUMENTS_COUNT
        const keysToDelete = allDocs.slice(0, excess).map(d => d.id)
        if (keysToDelete.length > 0) {
          await db.documents.bulkDelete(keysToDelete)
        }
        allDocs.splice(0, excess)
      }

      // 2. Size eviction (max 100MB of blobs)
      let totalBlobSize = allDocs.reduce((acc, doc) => acc + (doc.fileData?.size || 0), 0)
      if (totalBlobSize > MAX_DOCUMENTS_BLOB_BYTES) {
        for (const doc of allDocs) {
          if (totalBlobSize <= MAX_DOCUMENTS_BLOB_BYTES) break
          if (doc.fileData) {
            totalBlobSize -= doc.fileData.size
            delete doc.fileData
            await db.documents.put(doc)
          }
        }
      }
    }


    // Evict speech cache: keep newest MAX_SPEECH_CACHE entries
    const speechCount = await db.speechCache.count()
    if (speechCount > MAX_SPEECH_CACHE) {
      const allSpeech = await db.speechCache.toArray()
      allSpeech.sort((a, b) => (a.updatedAt ?? 0) - (b.updatedAt ?? 0))
      const excess = allSpeech.length - MAX_SPEECH_CACHE
      const keysToDelete = allSpeech.slice(0, excess).map((s) => s.text)
      if (keysToDelete.length > 0) {
        await db.speechCache.bulkDelete(keysToDelete)
      }
    }

    // Evict old chat messages: keep newest 200 per session
    const sessionIds = await db.chatSessions.toCollection().primaryKeys()
    for (const sid of sessionIds) {
      const msgs = await db.chatHistory.where("sessionId").equals(sid as string).toArray()
      if (msgs.length > MAX_MESSAGES_PER_SESSION) {
        msgs.sort((a, b) => a.timestamp - b.timestamp)
        const excess = msgs.length - MAX_MESSAGES_PER_SESSION
        const ids = msgs.slice(0, excess).map((m) => m.id!).filter(Boolean)
        await db.chatHistory.bulkDelete(ids)
      }
    }

    // Evict old request logs: older than 24 hours
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000
    await db.requestLogs.where("timestamp").below(oneDayAgo).delete()

    // Evict orphaned toc embeddings
    const validDocIds = (await db.documents.toArray()).map((d) => d.id)
    if (validDocIds.length > 0) {
      const orphaned = await db.tocEmbeddings.where("fingerprint").noneOf(validDocIds).toArray()
      if (orphaned.length > 0) {
        await db.tocEmbeddings.bulkDelete(orphaned.map((e) => e.id!).filter(Boolean))
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "QuotaExceededError") {
      console.warn("IndexedDB quota exceeded; evicting aggressively")
      await db.speechCache.clear()
    }
  }
}

export const db = new StratumDatabase()

