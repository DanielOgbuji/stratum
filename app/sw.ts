/// <reference lib="webworker" />
import { precacheAndRoute } from "workbox-precaching"
import { registerRoute } from "workbox-routing"
import { CacheFirst, NetworkFirst } from "workbox-strategies"
import { ExpirationPlugin } from "workbox-expiration"

declare let self: ServiceWorkerGlobalScope

precacheAndRoute(self.__WB_MANIFEST)

const navigationRoute = registerRoute(
  ({ request }) => request.mode === "navigate",
  new NetworkFirst({ cacheName: "pages" })
)

navigationRoute.setCatchHandler(async () => {
  const cachedResponse = await caches.match("/index.html", { ignoreSearch: true })
  if (cachedResponse) return cachedResponse
  return new Response("Stratum is offline", { status: 503, headers: { "Content-Type": "text/plain" } })
})

registerRoute(
  ({ url }) => url.pathname.endsWith(".pdf"),
  new NetworkFirst({
    cacheName: "documents",
    plugins: [
      new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 7 }),
    ],
  })
)

registerRoute(
  ({ request }) => request.destination === "image",
  new CacheFirst({
    cacheName: "images",
    plugins: [
      new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 30 }),
    ],
  })
)

registerRoute(
  ({ request, url }) =>
    !url.pathname.includes("/.vite/") &&
    (request.destination === "style" || request.destination === "script" || request.destination === "font"),
  new CacheFirst({
    cacheName: "static",
    plugins: [
      new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 }),
    ],
  })
)

self.addEventListener("message", (event) => {
  if ((event.data as Record<string, unknown>)?.type === "SKIP_WAITING") {
    void self.skipWaiting()
  }
})
