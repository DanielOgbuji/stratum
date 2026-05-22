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

class StratumDatabase extends Dexie {
  file!: Table<FileHistory>
  config!: Table<AppConfig>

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
  }
}

export const db = new StratumDatabase()
