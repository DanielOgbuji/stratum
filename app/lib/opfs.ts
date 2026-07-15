import { db } from "~/lib/db"
import { toast } from "sonner"

interface OpfsDirHandle {
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<OpfsDirHandle>
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileSystemFileHandle>
  removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>
  entries(): AsyncIterable<[string, FileSystemHandle]>
  values(): AsyncIterableIterator<FileSystemHandle>
  [Symbol.asyncDispose](): Promise<void>
}

const ROOT_DIR = "stratum"
const SIZE_LIMIT_KEY = "opfs_size_limit_mb"
const BYTES_USED_KEY = "opfs_bytes_used"

const DEFAULT_LIMIT_MB = 5120

async function getRoot(): Promise<OpfsDirHandle> {
  const root = await navigator.storage.getDirectory()
  const dir = await root.getDirectoryHandle(ROOT_DIR, { create: true })
  return dir as unknown as OpfsDirHandle
}

export async function saveToOpfs(
  fingerprint: string,
  file: File
): Promise<void> {
  const limitMb = await getLimitMb()
  if (limitMb > 0) {
    const used = await getBytesUsed()
    const ratio = (used + file.size) / (limitMb * 1024 * 1024)
    if (ratio > 1) {
      const limitGb = (limitMb / 1024).toFixed(1)
      toast.error("Storage limit reached", {
        description: `You've used ${(used / 1024 / 1024 / 1024).toFixed(1)} GB of ${limitGb} GB. Increase the limit or delete documents.`,
      })
      throw new Error("OPFS storage limit exceeded")
    }
    if (ratio > 0.8) {
      toast.warning("Approaching storage limit", {
        description: `You're at ${(ratio * 100).toFixed(0)}% of your ${(limitMb / 1024).toFixed(1)} GB limit.`,
      })
    }
  }

  const root = await getRoot()
  const fileHandle = await root.getFileHandle(`${fingerprint}.pdf`, {
    create: true,
  })
  const writable = await fileHandle.createWritable()
  await writable.write(file)
  await writable.close()

  await recalcBytesUsed()
}

export async function readFromOpfs(
  fingerprint: string,
  fileName: string
): Promise<File | null> {
  try {
    const root = await getRoot()
    const fileHandle = await root.getFileHandle(`${fingerprint}.pdf`)
    const rawFile = await fileHandle.getFile()
    return new File([rawFile], fileName, {
      type: "application/pdf",
      lastModified: rawFile.lastModified,
    })
  } catch {
    return null
  }
}

export async function deleteFromOpfs(fingerprint: string): Promise<void> {
  try {
    const root = await getRoot()
    await root.removeEntry(`${fingerprint}.pdf`)
    const doc = await db.documents.get(fingerprint)
    if (doc) {
      await subtractBytesUsed(doc.size)
    }
  } catch {
    // file may not exist
  }
}

async function getBytesUsed(): Promise<number> {
  const cfg = await db.config.get(BYTES_USED_KEY)
  return (cfg?.value as number) ?? 0
}

async function subtractBytesUsed(bytes: number): Promise<void> {
  const current = await getBytesUsed()
  await db.config.put({
    key: BYTES_USED_KEY,
    value: Math.max(0, current - bytes),
  })
}

export async function getLimitMb(): Promise<number> {
  const cfg = await db.config.get(SIZE_LIMIT_KEY)
  return (cfg?.value as number) ?? DEFAULT_LIMIT_MB
}

export async function setLimitMb(mb: number): Promise<void> {
  await db.config.put({ key: SIZE_LIMIT_KEY, value: mb })
}

export async function evictOrphanedOpfsFiles(): Promise<void> {
  const root = await getRoot()
  const validIds = new Set((await db.documents.toArray()).map((d) => d.id))
  const orphans: string[] = []
  for await (const [name] of root.entries()) {
    if (!name.endsWith(".pdf")) continue
    const fp = name.slice(0, -4)
    if (!validIds.has(fp)) orphans.push(name)
  }
  if (orphans.length === 0) return
  await Promise.allSettled(orphans.map((name) => root.removeEntry(name)))
}

export async function getUsageRatio(): Promise<{
  used: number
  limit: number
  ratio: number
}> {
  await evictOrphanedOpfsFiles()
  await recalcBytesUsed()
  const used = await getBytesUsed()
  const limit = (await getLimitMb()) * 1024 * 1024
  return { used, limit, ratio: limit > 0 ? used / limit : 0 }
}

export async function existsInOpfs(fingerprint: string): Promise<boolean> {
  try {
    const root = await getRoot()
    const fh = await root.getFileHandle(`${fingerprint}.pdf`)
    const f = await fh.getFile()
    return f.size > 0
  } catch {
    return false
  }
}

export async function recalcBytesUsed(): Promise<void> {
  let total = 0
  const root = await getRoot()
  for await (const [name] of root.entries()) {
    if (!name.endsWith(".pdf")) continue
    const fh = await root.getFileHandle(name)
    const f = await fh.getFile()
    total += f.size
  }
  await db.config.put({ key: BYTES_USED_KEY, value: total })
}
