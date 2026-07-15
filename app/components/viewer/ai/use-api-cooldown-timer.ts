import { useState, useEffect } from "react"
import { getCoordinatorCooldown } from "~/lib/ai/gemini-client"

export function useApiCooldownTimer(isLoading: boolean) {
  const [cooldownSecs, setCooldownSecs] = useState<number | null>(null)

  useEffect(() => {
    if (!isLoading) {
      setCooldownSecs(null)
      return
    }
    const timer = setInterval(() => {
      const cd = getCoordinatorCooldown("chat")
      setCooldownSecs(cd?.secondsLeft ?? null)
    }, 500)
    return () => clearInterval(timer)
  }, [isLoading])

  return cooldownSecs
}
