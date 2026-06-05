import Dexie, { type Table } from "dexie"

export interface FileHistory {
  id: string; // PDF Fingerprint
  page: number; // Last visited page
  name?: string; // PDF file name
  updatedAt?: number;
}

export interface AppConfig {
  key: string;
  value: unknown;
}

export interface ChatMessage {
  id?: number;
  documentId: string;
  role: "user" | "model";
  content: string;
  timestamp: number;
  model?: string;
  keyName?: string;
}

class StratumDatabase extends Dexie {
  file!: Table<FileHistory>
  config!: Table<AppConfig>
  chatHistory!: Table<ChatMessage>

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
  }
}

export const db = new StratumDatabase()
