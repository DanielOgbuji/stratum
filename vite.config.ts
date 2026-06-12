import { reactRouter } from "@react-router/dev/vite"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"
import tsconfigPaths from "vite-tsconfig-paths"
import { VitePWA } from "vite-plugin-pwa"

export default defineConfig({
  plugins: [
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
          // Universal fallback: white logo on teal
          { src: "/icons/icon-72.png", sizes: "72x72", type: "image/png" },
          { src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" },
          { src: "/icons/icon-128.png", sizes: "128x128", type: "image/png" },
          { src: "/icons/icon-144.png", sizes: "144x144", type: "image/png" },
          { src: "/icons/icon-152.png", sizes: "152x152", type: "image/png" },
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-384.png", sizes: "384x384", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/favicon.svg", sizes: "any", type: "image/svg+xml" },
          // Dark theme: white logo on near-black
          { src: "/icons/icon-dark-72.png", sizes: "72x72", type: "image/png", purpose: "any dark" },
          { src: "/icons/icon-dark-96.png", sizes: "96x96", type: "image/png", purpose: "any dark" },
          { src: "/icons/icon-dark-128.png", sizes: "128x128", type: "image/png", purpose: "any dark" },
          { src: "/icons/icon-dark-144.png", sizes: "144x144", type: "image/png", purpose: "any dark" },
          { src: "/icons/icon-dark-152.png", sizes: "152x152", type: "image/png", purpose: "any dark" },
          { src: "/icons/icon-dark-192.png", sizes: "192x192", type: "image/png", purpose: "any dark" },
          { src: "/icons/icon-dark-384.png", sizes: "384x384", type: "image/png", purpose: "any dark" },
          { src: "/icons/icon-dark-512.png", sizes: "512x512", type: "image/png", purpose: "any dark" },
          // Light theme: dark logo on white
          { src: "/icons/icon-light-72.png", sizes: "72x72", type: "image/png", purpose: "any light" },
          { src: "/icons/icon-light-96.png", sizes: "96x96", type: "image/png", purpose: "any light" },
          { src: "/icons/icon-light-128.png", sizes: "128x128", type: "image/png", purpose: "any light" },
          { src: "/icons/icon-light-144.png", sizes: "144x144", type: "image/png", purpose: "any light" },
          { src: "/icons/icon-light-152.png", sizes: "152x152", type: "image/png", purpose: "any light" },
          { src: "/icons/icon-light-192.png", sizes: "192x192", type: "image/png", purpose: "any light" },
          { src: "/icons/icon-light-384.png", sizes: "384x384", type: "image/png", purpose: "any light" },
          { src: "/icons/icon-light-512.png", sizes: "512x512", type: "image/png", purpose: "any light" },
          // Maskable for adaptive icons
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
