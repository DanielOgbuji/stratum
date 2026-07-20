import http from "node:http"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import process from "node:process"
import { pipeline, env } from "@huggingface/transformers"

// Configure Transformers cache
env.allowLocalModels = false
// eslint-disable-next-line sonarjs/publicly-writable-directories
env.cacheDir = "/tmp/transformers-cache"

let extractorPromise = null
function getExtractor() {
  extractorPromise ??= pipeline("feature-extraction", "nomic-ai/nomic-embed-text-v1.5", {
    dtype: "q8",
  })
  return extractorPromise
}

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CLIENT_DIR = path.join(__dirname, "build", "client")

const MIME_TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".mjs": "application/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".webmanifest": "application/manifest+json",
}

const server = http.createServer(async (req, res) => {
  // CORS Headers
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
  res.setHeader("Access-Control-Allow-Headers", "Content-Type")

  if (req.method === "OPTIONS") {
    res.writeHead(200)
    res.end()
    return
  }

  // Route API requests
  if (req.url === "/api/embed" && req.method === "POST") {
    try {
      let body = ""
      for await (const chunk of req) {
        body += chunk
      }
      const { chunks } = JSON.parse(body)
      if (!chunks || !Array.isArray(chunks)) {
        res.writeHead(400, { "Content-Type": "application/json" })
        res.end(JSON.stringify({ error: "Invalid chunks array" }))
        return
      }

      const extractor = await getExtractor()
      const results = []
      const batchSize = 5
      for (let i = 0; i < chunks.length; i += batchSize) {
        const group = chunks.slice(i, i + batchSize)
        const groupResults = await Promise.all(
          group.map(async (chunk) => {
            const output = await extractor(chunk, { pooling: "mean", normalize: true })
            return { chunk, embedding: Array.from(output.data) }
          })
        )
        results.push(...groupResults)
      }
      res.writeHead(200, { "Content-Type": "application/json" })
      res.end(JSON.stringify({ success: true, data: results }))
    } catch (error) {
      res.writeHead(500, { "Content-Type": "application/json" })
      res.end(JSON.stringify({ error: error.message || "Internal Server Error" }))
    }
    return
  }

  // Serve static files
  let filePath = path.join(CLIENT_DIR, req.url === "/" ? "index.html" : req.url.split("?")[0])

  // SPA fallback
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(CLIENT_DIR, "index.html")
  }

  const ext = path.extname(filePath).toLowerCase()
  const contentType = MIME_TYPES[ext] || "application/octet-stream"

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" })
      res.end("Not Found")
    } else {
      res.writeHead(200, { "Content-Type": contentType })
      res.end(data)
    }
  })
})

const PORT = process.env.PORT || 3000
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})
