import * as React from "react"
import { toast } from "sonner"

function showUpdateToast(sw: ServiceWorker) {
  if (sw.state === "installed") {
    toast("Update Available", {
      description: "A new version of Stratum is ready. Reload to apply.",
      action: {
        label: "Reload",
        onClick: () => {
          sw.postMessage({ type: "SKIP_WAITING" })
        },
      },
      duration: Infinity,
    })
  }
}

export function usePwaUpdate() {
  React.useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return

    let activeWorker: ServiceWorker | null = null
    let swReg: ServiceWorkerRegistration | null = null
    let refreshing = false

    const handleControllerChange = () => {
      if (refreshing) return
      refreshing = true
      window.location.reload()
    }

    const handleStateChange = () => {
      if (activeWorker) {
        showUpdateToast(activeWorker)
      }
    }

    const handleUpdateFound = () => {
      if (!swReg) return
      const newWorker = swReg.installing
      if (!newWorker) return

      if (activeWorker) {
        activeWorker.removeEventListener("statechange", handleStateChange)
      }

      activeWorker = newWorker
      // eslint-disable-next-line @eslint-react/web-api-no-leaked-event-listener
      newWorker.addEventListener("statechange", handleStateChange)
    }

     
    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange)

    navigator.serviceWorker.getRegistration()
      .then((reg) => {
        if (!reg) return
        swReg = reg
        // eslint-disable-next-line @eslint-react/web-api-no-leaked-event-listener
        reg.addEventListener("updatefound", handleUpdateFound)

        if (reg.waiting) {
          showUpdateToast(reg.waiting)
        }
      })
      .catch((error: unknown) => {
        console.error("Failed to get service worker registration:", error)
      })

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange)
      if (swReg) {
        swReg.removeEventListener("updatefound", handleUpdateFound)
      }
      if (activeWorker) {
        activeWorker.removeEventListener("statechange", handleStateChange)
      }
    }
  }, [])
}
