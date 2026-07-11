import { useState, useEffect, useRef, useCallback } from "react"
import type { Step } from "~/lib/db"

interface UseAiStepperParams {
  pageCount: number
  currentPage: number
  onPageSelect: (page: number) => void
  speak: (text: string) => void
  stopSpeaking: () => void
  isSpeaking: boolean
  isSpeakingLoading: boolean
  speechEnabled: boolean
}

export function useAiStepper({
  pageCount,
  currentPage,
  onPageSelect,
  speak,
  stopSpeaking,
  isSpeaking,
  isSpeakingLoading,
  speechEnabled,
}: UseAiStepperParams) {
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [steps, setSteps] = useState<Step[]>([])
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [isAutoplayActive, setIsAutoplayActive] = useState(false)
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [autoplayProgress, setAutoplayProgress] = useState(0)
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [isPageTurning, setIsPageTurning] = useState(false)

  const lastNavigatedStepIndexRef = useRef<number | null>(null)
  const lastSpokenStepIndexRef = useRef<number | null>(null)
  const pageTurnTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const progressTimerRef = useRef<NodeJS.Timeout | null>(null)

  const stepsRef = useRef<Step[]>([])
  const currentStepIndexRef = useRef(currentStepIndex)
  const isAutoplayActiveRef = useRef(isAutoplayActive)

  useEffect(() => {
    stepsRef.current = steps
  }, [steps])

  useEffect(() => {
    currentStepIndexRef.current = currentStepIndex
  }, [currentStepIndex])

  useEffect(() => {
    isAutoplayActiveRef.current = isAutoplayActive
  }, [isAutoplayActive])

  const isSpeakingActive = isSpeaking || isSpeakingLoading

  const toggleAutoplay = useCallback(() => {
    setIsAutoplayActive((prev) => {
      const next = !prev
      if (!next) {
        stopSpeaking()
      } else {
        if (steps[currentStepIndex]) {
          speak(steps[currentStepIndex].explanation)
        }
      }
      return next
    })
  }, [steps, currentStepIndex, speak, stopSpeaking])

  const nextStep = useCallback(() => {
    setIsAutoplayActive(false)
    stopSpeaking()
    if (currentStepIndex < steps.length - 1) {
      setCurrentStepIndex((prev) => prev + 1)
    }
  }, [currentStepIndex, steps.length, stopSpeaking])

  const prevStep = useCallback(() => {
    setIsAutoplayActive(false)
    stopSpeaking()
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1)
    }
  }, [currentStepIndex, stopSpeaking])

  const exitStepper = useCallback(() => {
    setIsAutoplayActive(false)
    stopSpeaking()
    setSteps([])
    setCurrentStepIndex(0)
    setAutoplayProgress(0)
    setIsPageTurning(false)
    lastNavigatedStepIndexRef.current = null
    lastSpokenStepIndexRef.current = null
    if (pageTurnTimeoutRef.current) {
      clearTimeout(pageTurnTimeoutRef.current)
      pageTurnTimeoutRef.current = null
    }
  }, [stopSpeaking])

  const startStepper = useCallback(
    (messageSteps: Step[]) => {
      if (!messageSteps || messageSteps.length === 0) return
      setIsAutoplayActive(false)
      stopSpeaking()
      setSteps(messageSteps)
      setCurrentStepIndex(0)
      setAutoplayProgress(0)
      setIsPageTurning(false)
      lastNavigatedStepIndexRef.current = null
      lastSpokenStepIndexRef.current = null
      if (pageTurnTimeoutRef.current) {
        clearTimeout(pageTurnTimeoutRef.current)
        pageTurnTimeoutRef.current = null
      }
      setIsAutoplayActive(true)
    },
    [stopSpeaking]
  )

  // Handle countdown progress and autoplay transitions
  /* eslint-disable react-hooks/set-state-in-effect -- timer-based autoplay progress with multiple state mutations; not derived state */
  useEffect(() => {
    if (!isAutoplayActive || isSpeakingActive || isPageTurning || steps.length === 0) {
      setAutoplayProgress(0)
      if (progressTimerRef.current) {
        clearInterval(progressTimerRef.current)
        progressTimerRef.current = null
      }
      return
    }

    const durationMs = 2000
    const intervalMs = 100
    let elapsedMs = 0

    const timerId = setInterval(() => {
      elapsedMs += intervalMs
      const pct = Math.min(100, (elapsedMs / durationMs) * 100)
      setAutoplayProgress(pct)

      if (elapsedMs >= durationMs) {
        clearInterval(timerId)
        progressTimerRef.current = null

        // Go to next step
        if (currentStepIndexRef.current < stepsRef.current.length - 1) {
          setCurrentStepIndex((prev) => prev + 1)
        } else {
          // Autoplay finished!
          setIsAutoplayActive(false)
        }
      }
    }, intervalMs)
    progressTimerRef.current = timerId

    return () => {
      clearInterval(timerId)
    }
  }, [isAutoplayActive, isSpeakingActive, isPageTurning, steps, currentStepIndex])
  /* eslint-enable react-hooks/set-state-in-effect */

  // Process and load the active step
  /* eslint-disable react-hooks/set-state-in-effect -- orchestrates navigation, timers, and speech; not derived state */
  useEffect(() => {
    if (steps.length === 0 || !steps[currentStepIndex]) {
      lastNavigatedStepIndexRef.current = null
      lastSpokenStepIndexRef.current = null
      setIsPageTurning(false)
      if (pageTurnTimeoutRef.current) {
        clearTimeout(pageTurnTimeoutRef.current)
        pageTurnTimeoutRef.current = null
      }
      return
    }

    const step = steps[currentStepIndex]

    // 1. Trigger navigation if we haven't navigated for this step yet
    if (lastNavigatedStepIndexRef.current !== currentStepIndex) {
      lastNavigatedStepIndexRef.current = currentStepIndex
      if (step.page >= 1 && step.page <= pageCount) {
        if (currentPage !== step.page) {
          setIsPageTurning(true)
          if (pageTurnTimeoutRef.current) {
            clearTimeout(pageTurnTimeoutRef.current)
          }
          pageTurnTimeoutRef.current = setTimeout(() => {
            setIsPageTurning(false)
            pageTurnTimeoutRef.current = null
          }, 2000)
          onPageSelect(step.page)
        } else {
          setIsPageTurning(false)
        }
      }
    }

    // 2. Check if page turning is complete (currentPage matches target page or turning is false)
    const isTargetPageReached = currentPage === step.page

    if (isTargetPageReached) {
      setIsPageTurning(false)
      if (pageTurnTimeoutRef.current) {
        clearTimeout(pageTurnTimeoutRef.current)
        pageTurnTimeoutRef.current = null
      }

      // If we haven't spoken yet for this step, trigger speech
      if (lastSpokenStepIndexRef.current !== currentStepIndex && speechEnabled) {
        lastSpokenStepIndexRef.current = currentStepIndex
        speak(step.explanation)
      }
    }
  }, [steps, currentStepIndex, currentPage, pageCount, speechEnabled, onPageSelect, speak, isPageTurning])
  /* eslint-enable react-hooks/set-state-in-effect */

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pageTurnTimeoutRef.current) clearTimeout(pageTurnTimeoutRef.current)
      if (progressTimerRef.current) clearInterval(progressTimerRef.current)
    }
  }, [])

  return {
    steps,
    currentStepIndex,
    isAutoplayActive,
    autoplayProgress,
    isPageTurning,
    toggleAutoplay,
    nextStep,
    prevStep,
    exitStepper,
    startStepper,
  }
}
