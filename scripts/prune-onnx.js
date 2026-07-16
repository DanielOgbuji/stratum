import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const targetDir = path.resolve(__dirname, "../node_modules/onnxruntime-node/bin/napi-v3")

if (fs.existsSync(targetDir)) {
  console.log(`[PruneONNX] Found napi-v3 directory at: ${targetDir}`)
  const subdirs = fs.readdirSync(targetDir)
  for (const subdir of subdirs) {
    if (subdir === "win32" || subdir === "darwin") {
      const fullPath = path.join(targetDir, subdir)
      try {
        fs.rmSync(fullPath, { recursive: true, force: true })
        console.log(`[PruneONNX] Successfully removed unused binary directory: ${subdir}`)
      } catch (err) {
        console.error(`[PruneONNX] Failed to remove ${subdir}:`, err)
      }
    }
  }
} else {
  console.warn(`[PruneONNX] Directory not found (skipping): ${targetDir}`)
}
