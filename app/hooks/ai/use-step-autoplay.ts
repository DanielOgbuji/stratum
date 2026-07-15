import { useState, useEffect, useRef, useCallback } from "react"
import type { Step } from "~/lib/db"

interface UseStepAutoplayParams {
  isAutoplayActive: boolean
  isSpeakingActive: boolean
  isPageTurning: boolean
  steps: Step[]
  currentStepIndex: number
  onAdvanceStep: () => void
  onAutoplayFinished: () => void
}

const DURATION_MS = 3000
const INTERVAL_MS = 100

export function useStepAutoplay({
  isAutoplayActive,
  isSpeakingActive,
  isPageTurning,
  steps,
  currentStepIndex,
  onAdvanceStep,
  onAutoplayFinished,
}: UseStepAutoplayParams) {
  const [autoplayProgress, setAutoplayProgress] = useState(0)
  const progressTimerRef = useRef<NodeJS.Timeout | null>(null)

  const stepsRef = useRef(steps)
  stepsRef.current = steps
  const currentStepIndexRef = useRef(currentStepIndex)
  currentStepIndexRef.current = currentStepIndex

  useEffect(() => {
    if (!isAutoplayActive || isSpeakingActive || isPageTurning || steps.length === 0) {
      setAutoplayProgress(0)
      if (progressTimerRef.current) {
        clearInterval(progressTimerRef.current)
        progressTimerRef.current = null
      }
      return
    }

    let elapsedMs = 0

    const timerId = setInterval(() => {
      elapsedMs += INTERVAL_MS
      const pct = Math.min(100, (elapsedMs / DURATION_MS) * 100)
      setAutoplayProgress(pct)

      if (elapsedMs >= DURATION_MS) {
        clearInterval(timerId)
        progressTimerRef.current = null

        if (currentStepIndexRef.current < stepsRef.current.length - 1) {
          onAdvanceStep()
        } else {
          onAutoplayFinished()
        }
      }
    }, INTERVAL_MS)
    progressTimerRef.current = timerId

    return () => {
      clearInterval(timerId)
    }
  }, [isAutoplayActive, isSpeakingActive, isPageTurning, steps.length, currentStepIndex, onAdvanceStep, onAutoplayFinished])

  const resetProgress = useCallback(() => {
    setAutoplayProgress(0)
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current)
      progressTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      if (progressTimerRef.current) clearInterval(progressTimerRef.current)
    }
  }, [])

  return { autoplayProgress, resetProgress }
}
