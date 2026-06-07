import Dexie, { type Table } from "dexie"

export interface FileHistory {
  id: string // PDF Fingerprint
  page: number // Last visited page
  name?: string // PDF file name
  updatedAt?: number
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
}

export interface SpeechCache {
  text: string
  audioData: Blob
}

class StratumDatabase extends Dexie {
  file!: Table<FileHistory>
  config!: Table<AppConfig>
  chatHistory!: Table<ChatMessage>
  chatSessions!: Table<ChatSession>
  vectorCache!: Table<VectorCache>
  speechCache!: Table<SpeechCache>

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
  }
}

export const db = new StratumDatabase()

