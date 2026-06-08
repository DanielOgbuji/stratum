import { reactRouter } from "@react-router/dev/vite"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"
import tsconfigPaths from "vite-tsconfig-paths"

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("three")) {
              return "vendor-three"
            }
            if (id.includes("pdfjs-dist")) {
              return "vendor-pdfjs"
            }
            if (id.includes("@phosphor-icons")) {
              return "vendor-icons"
            }
            if (id.includes("katex")) {
              return "vendor-katex"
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
            if (id.includes("react") || id.includes("scheduler")) {
              return "vendor-react"
            }
            return "vendor-helpers"
          }
        },
      },
    },
  },
})
