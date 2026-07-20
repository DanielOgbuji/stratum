import { pipeline, env } from "@huggingface/transformers"
import type { IncomingMessage, ServerResponse } from "node:http"

// Vercel read-only filesystem except /tmp
env.allowLocalModels = false
// eslint-disable-next-line sonarjs/publicly-writable-directories
env.cacheDir = "/tmp/transformers-cache"

type EmbedResponse = ServerResponse & {
  status: (code: number) => EmbedResponse
  json: (body: Record<string, unknown>) => void
}

type Extractor = (
  text: string,
  opts: { pooling: string; normalize: boolean }
) => Promise<{ data: Float32Array }>

let extractorPromise: Promise<Extractor> | null = null

function getExtractor(): Promise<Extractor> {
  extractorPromise ??= pipeline("feature-extraction", "nomic-ai/nomic-embed-text-v1.5", { dtype: "q8" }) as Promise<Extractor>
  return extractorPromise
}

export default async function handler(
  req: IncomingMessage,
  res: EmbedResponse
) {
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS")
  res.setHeader("Access-Control-Allow-Headers", "Content-Type")

  if (req.method === "OPTIONS") {
    res.writeHead(200)
    res.end()
    return
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" })
  }

  try {
    const body = JSON.parse(await new Promise<string>((resolve, reject) => {
      let data = ""
      req.on("data", (chunk: string) => { data += chunk })
      req.on("end", () => resolve(data))
      req.on("error", reject)
    })) as { chunks: string[] }
    const { chunks } = body

    if (!chunks || !Array.isArray(chunks)) {
      return res.status(400).json({ error: "Invalid chunks array provided" })
    }

    const extractor = await getExtractor()
    const results: { chunk: string; embedding: number[] }[] = []

    // Process chunks in parallel groups of 5 to balance performance, memory usage, and timeout limits
    const batchSize = 5
    for (let i = 0; i < chunks.length; i += batchSize) {
      const group = chunks.slice(i, i + batchSize)
      const groupResults = await Promise.all(
        group.map(async (chunk) => {
          const output = await extractor(chunk, {
            pooling: "mean",
            normalize: true,
          })
          return { chunk, embedding: Array.from(output.data) }
        })
      )
      results.push(...groupResults)
    }

    return res.status(200).json({ success: true, data: results })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal Server Error"
    return res.status(500).json({ error: message })
  }
}
