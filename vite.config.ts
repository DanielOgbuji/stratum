import { reactRouter } from "@react-router/dev/vite"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"
import tsconfigPaths from "vite-tsconfig-paths"
import { VitePWA } from "vite-plugin-pwa"

export default defineConfig({
  plugins: [
    {
      name: "api-embed-middleware",
      configureServer(server) {
        // Module-level singleton: model loads once on first request, reused for all subsequent calls
        interface EmbeddingOutput { data: Float32Array }
        type EmbeddingExtractor = (
          text: string,
          opts?: { pooling: string; normalize: boolean }
        ) => Promise<EmbeddingOutput>

        let extractorSingleton: Promise<EmbeddingExtractor> | null = null

        function getExtractor(): Promise<EmbeddingExtractor> {
          extractorSingleton ??= (async () => {
            const { pipeline, env } = await import("@huggingface/transformers")
            env.allowLocalModels = false
            env.cacheDir = "./.cache/transformers-cache"
            // Use INT8 quantized model (22MB) matching the production Vercel function
            return pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", {
              dtype: "q8",
            }) as Promise<EmbeddingExtractor>
          })()
          return extractorSingleton
        }

        server.middlewares.use(async (req, res, next) => {
          if (req.url === "/api/embed" && req.method === "POST") {
            try {
              let body = ""
              for await (const chunk of req) {
                body += chunk
              }
              const { chunks } = JSON.parse(body) as { chunks: string[] }
              if (!chunks || !Array.isArray(chunks)) {
                res.statusCode = 400
                res.end(JSON.stringify({ error: "Invalid chunks array" }))
                return
              }

              const extractor = await getExtractor()
              const results: { chunk: string; embedding: number[] }[] = []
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
              res.setHeader("Content-Type", "application/json")
              res.end(JSON.stringify({ success: true, data: results }))
            } catch (error: unknown) {
              res.statusCode = 500
              const message = error instanceof Error ? error.message : "Internal server error"
              res.end(JSON.stringify({ error: message }))
            }
          } else {
            next()
          }
        })
      }
    },
    tailwindcss(),
    reactRouter(),
    tsconfigPaths(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "app",
      filename: "sw.ts",
      outDir: "build/client",
      registerType: "autoUpdate",
      devOptions: {
        enabled: true,
        type: "module",
      },
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2,woff}"],
        globIgnores: ["**/registerSW.js"],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      manifest: {
        name: "Stratum",
        short_name: "Stratum",
        description: "3D Flipbook Viewer",
        start_url: "/",
        scope: "/",
        display: "standalone",
        display_override: ["window-controls-overlay", "standalone", "fullscreen"],
        orientation: "any",
        theme_color: "#0092B8",
        background_color: "#090B0C",
        categories: ["productivity", "utilities"],
        icons: [
          // White logo on teal — used everywhere on Windows
          { src: "/icons/icon-72.png", sizes: "72x72", type: "image/png" },
          { src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" },
          { src: "/icons/icon-128.png", sizes: "128x128", type: "image/png" },
          { src: "/icons/icon-144.png", sizes: "144x144", type: "image/png" },
          { src: "/icons/icon-152.png", sizes: "152x152", type: "image/png" },
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-384.png", sizes: "384x384", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/favicon.png", sizes: "48x48", type: "image/png" },
          // Maskable for Android adaptive icons
          {
            src: "/icons/icon-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        chunkFileNames: "assets/[name]-[hash].js",
        entryFileNames: "assets/[name]-[hash].js",
        assetFileNames: (assetInfo) => {
          const name = assetInfo.names?.[0] || assetInfo.originalFileNames?.[0] || ""
          if (name.endsWith(".mjs")) {
            return "assets/[name]-[hash].js"
          }
          return "assets/[name]-[hash][extname]"
        },
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("three")) {
              return "vendor-three"
            }
            if (id.includes("pdfjs-dist")) {
              return "vendor-pdfjs"
            }
            if (id.includes("katex")) {
              return "vendor-katex"
            }
            if (id.includes("@phosphor-icons")) {
              return "vendor-icons"
            }
            if (
              id.includes("react-markdown") ||
              id.includes("remark") ||
              id.includes("rehype") ||
              id.includes("micromark") ||
              id.includes("unist") ||
              id.includes("mdast") ||
              id.includes("vfile") ||
              id.includes("property-information") ||
              id.includes("space-separated-tokens") ||
              id.includes("comma-separated-tokens")
            ) {
              return "vendor-markdown"
            }
          }
        },
      },
    },
  },
})
