import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { db, evictStaleData } from "~/lib/db"

describe("evictStaleData - Documents Eviction", () => {
  beforeEach(async () => {
    await resetDatabase()
  })

  afterEach(async () => {
    await resetDatabase()
  })

  it("evicts oldest documents when document count exceeds MAX_DOCUMENTS_COUNT (10)", async () => {
    const now = Date.now()
    const docs = Array.from({ length: 11 }, (_, i) => ({
      id: `doc-${i}`,
      name: `document-${i}.pdf`,
      size: 1024,
      pageCount: 10,
      lastOpened: now - (11 - i) * 1000,
      coverUrl: `cover-${i}.png`,
    }))

    await db.documents.bulkPut(docs)

    expect(await db.documents.count()).toBe(11)

    await evictStaleData()

    expect(await db.documents.count()).toBe(10)

    const oldestDoc = await db.documents.get("doc-0")
    expect(oldestDoc).toBeUndefined()

    const newestDoc = await db.documents.get("doc-10")
    expect(newestDoc).toBeDefined()
  })
})

async function resetDatabase() {
  if (!db.isOpen()) {
    await db.open()
  }
  await Promise.all([
    db.config.clear(),
    db.file.clear(),
    db.documents.clear(),
  ])
}
