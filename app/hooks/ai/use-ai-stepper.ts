import { useState, useEffect, useRef, useCallback } from "react"
import type { Step } from "~/lib/db"
import { useStepAutoplay } from "./use-step-autoplay"

function clearTimeoutRef(ref: { current: NodeJS.Timeout | null }) {
  if (ref.current) {
    clearTimeout(ref.current)
    ref.current = null
  }
}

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
  const [steps, setSteps] = useState<Step[]>([])
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const [isAutoplayActive, setIsAutoplayActive] = useState(false)
  const [isPageTurning, setIsPageTurning] = useState(false)
  const isPageTurningRef = useRef(false)

  const lastNavigatedStepIndexRef = useRef<number | null>(null)
  const lastSpokenStepIndexRef = useRef<number | null>(null)
  const pageTurnTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const isSpeakingActive = isSpeaking || isSpeakingLoading

  const { autoplayProgress, resetProgress } = useStepAutoplay({
    isAutoplayActive,
    isSpeakingActive,
    isPageTurning,
    steps,
    currentStepIndex,
    onAdvanceStep: useCallback(() => setCurrentStepIndex((prev) => prev + 1), []),
    onAutoplayFinished: useCallback(() => setIsAutoplayActive(false), []),
  })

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
    setIsPageTurning(false)
    resetProgress()
    lastNavigatedStepIndexRef.current = null
    lastSpokenStepIndexRef.current = null
    clearTimeoutRef(pageTurnTimeoutRef)
  }, [stopSpeaking, resetProgress])

  const startStepper = useCallback(
    (messageSteps: Step[]) => {
      if (!messageSteps || messageSteps.length === 0) return
      setIsAutoplayActive(false)
      stopSpeaking()
      setSteps(messageSteps)
      setCurrentStepIndex(0)
      setIsPageTurning(false)
      resetProgress()
      lastNavigatedStepIndexRef.current = null
      lastSpokenStepIndexRef.current = null
      clearTimeoutRef(pageTurnTimeoutRef)
      setIsAutoplayActive(true)
    },
    [stopSpeaking, resetProgress]
  )

  useEffect(() => {
    if (steps.length === 0 || !steps[currentStepIndex]) {
      lastNavigatedStepIndexRef.current = null
      lastSpokenStepIndexRef.current = null
      setIsPageTurning(false)
      clearTimeoutRef(pageTurnTimeoutRef)
      return
    }

    const step = steps[currentStepIndex]

    // 1. Trigger navigation if we haven't navigated for this step yet
    if (lastNavigatedStepIndexRef.current !== currentStepIndex) {
      lastNavigatedStepIndexRef.current = currentStepIndex
      if (step.page >= 1 && step.page <= pageCount) {
        if (currentPage !== step.page) {
          isPageTurningRef.current = true
          setIsPageTurning(true)
          clearTimeoutRef(pageTurnTimeoutRef)
          pageTurnTimeoutRef.current = setTimeout(() => {
            isPageTurningRef.current = false
            setIsPageTurning(false)
            pageTurnTimeoutRef.current = null
          }, 2000)
          onPageSelect(step.page)
        } else {
          isPageTurningRef.current = false
          setIsPageTurning(false)
        }
      }
    }

    // 2. Check if page turning is complete (currentPage matches target page or turning is false)
    const isTargetPageReached = currentPage === step.page || !isPageTurningRef.current

    if (isTargetPageReached) {
      isPageTurningRef.current = false
      setIsPageTurning(false)
      clearTimeoutRef(pageTurnTimeoutRef)

      // If we haven't spoken yet for this step, trigger speech
      if (lastSpokenStepIndexRef.current !== currentStepIndex && speechEnabled) {
        lastSpokenStepIndexRef.current = currentStepIndex
        speak(step.explanation)
      }
    }
  }, [steps, currentStepIndex, currentPage, pageCount, speechEnabled, onPageSelect, speak])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pageTurnTimeoutRef.current) clearTimeout(pageTurnTimeoutRef.current)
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
