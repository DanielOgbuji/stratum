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

export interface VectorCache {
  id?: number
  documentId: string
  pageNumber: number
  text: string
  vector: number[]
  updatedAt: number
}

export interface SpeechCache {
  text: string
  audioData: Blob
  updatedAt: number
}

class StratumDatabase extends Dexie {
  file!: Table<FileHistory>
  config!: Table<AppConfig>
  chatHistory!: Table<ChatMessage>
  chatSessions!: Table<ChatSession>
  vectorCache!: Table<VectorCache>
  speechCache!: Table<SpeechCache>
  documents!: Table<DocumentMetadata>

  constructor() {
    super("stratum")
    this.version(1).stores({
      file: "id, page",
      config: "key,value",
    })
    this.version(2).stores({
      file: "id, page",
      config: "key",
    })
    this.version(3).stores({
      file: "id, page",
      config: "key",
      chatHistory: "++id, documentId",
    })
    this.version(4).stores({
      file: "id, page",
      config: "key",
      chatHistory: "++id, documentId",
      vectorCache: "++id, documentId, [documentId+pageNumber]",
    })
    this.version(5).stores({
      file: "id, page",
      config: "key",
      chatHistory: "++id, documentId, sessionId",
      chatSessions: "id, documentId",
      vectorCache: "++id, documentId, [documentId+pageNumber]",
    })
    this.version(6).stores({
      file: "id, page",
      config: "key",
      chatHistory: "++id, documentId, sessionId",
      chatSessions: "id, documentId",
      vectorCache: "++id, documentId, [documentId+pageNumber]",
      speechCache: "text",
    })
    this.version(7).stores({
      file: "id, page",
      config: "key",
      chatHistory: "++id, documentId, sessionId",
      chatSessions: "id, documentId",
      vectorCache: "++id, documentId, [documentId+pageNumber]",
      speechCache: "text",
      documents: "id, lastOpened",
    })
  }
}

const MAX_VECTOR_DOCUMENTS = 10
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
    // Evict vector cache: keep only 10 most recently accessed documents
    const allVectors = await db.vectorCache.toArray()
    const docMap = new Map<string, number>()
    for (const v of allVectors) {
      const existing = docMap.get(v.documentId) ?? 0
      docMap.set(v.documentId, Math.max(existing, v.updatedAt ?? 0))
    }
    if (docMap.size > MAX_VECTOR_DOCUMENTS) {
      const sorted = [...docMap.entries()].sort((a, b) => b[1] - a[1])
      const keep = new Set(sorted.slice(0, MAX_VECTOR_DOCUMENTS).map(([id]) => id))
      const idsToDelete = allVectors
        .filter((v) => !keep.has(v.documentId))
        .map((v) => v.id!)
      if (idsToDelete.length > 0) {
        await db.vectorCache.bulkDelete(idsToDelete)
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
  } catch (err) {
    if (err instanceof DOMException && err.name === "QuotaExceededError") {
      console.warn("IndexedDB quota exceeded; evicting aggressively")
      await db.vectorCache.clear()
      await db.speechCache.clear()
    }
  }
}

export const db = new StratumDatabase()

