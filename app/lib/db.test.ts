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
      fileData: new Blob([`content-${i}`], { type: "application/pdf" }),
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

  it("evicts oldest document blobs when total size exceeds 500MB, retaining metadata", async () => {
    const now = Date.now()
    const size100MB = 100 * 1024 * 1024
    const mockBlob = { size: size100MB, type: "application/pdf" } as unknown as Blob

    const docs = Array.from({ length: 6 }, (_, i) => ({
      id: `large-doc-${i}`,
      name: `large-document-${i}.pdf`,
      size: size100MB,
      pageCount: 15,
      lastOpened: now - (6 - i) * 1000,
      coverUrl: `cover-${i}.png`,
      fileData: mockBlob,
    }))

    await db.documents.bulkPut(docs)

    const initialDocs = await db.documents.toArray()
    const totalInitialSize = initialDocs.reduce((acc, d) => acc + (d.fileData?.size || 0), 0)
    expect(totalInitialSize).toBe(600 * 1024 * 1024)

    await evictStaleData()


    expect(await db.documents.count()).toBe(6)

    const oldestDoc = await db.documents.get("large-doc-0")
    expect(oldestDoc).toBeDefined()
    expect(oldestDoc?.fileData).toBeUndefined()
    expect(oldestDoc?.name).toBe("large-document-0.pdf")

    const newestDoc = await db.documents.get("large-doc-5")
    expect(newestDoc).toBeDefined()
    expect(newestDoc?.fileData).toBeDefined()
    expect(newestDoc?.fileData?.size).toBe(size100MB)

    const finalDocs = await db.documents.toArray()
    const totalFinalSize = finalDocs.reduce((acc, d) => acc + (d.fileData?.size || 0), 0)
    expect(totalFinalSize).toBeLessThanOrEqual(500 * 1024 * 1024)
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
