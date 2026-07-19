import { useState, useEffect } from "react"

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(() => typeof globalThis !== "undefined" && "navigator" in globalThis ? globalThis.navigator.onLine : true)

  useEffect(() => {
    const goOnline = () => setIsOnline(true)
    const goOffline = () => setIsOnline(false)
    globalThis.addEventListener("online", goOnline)
    globalThis.addEventListener("offline", goOffline)
    return () => {
      globalThis.removeEventListener("online", goOnline)
      globalThis.removeEventListener("offline", goOffline)
    }
  }, [])

  return isOnline
}
