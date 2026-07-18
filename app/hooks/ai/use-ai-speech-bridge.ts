import { useState, useCallback, useRef } from "react"
import type { Step } from "~/lib/db"
import { useSpeechToText } from "~/hooks/use-speech-to-text"
import { useTextToSpeech } from "~/hooks/use-text-to-speech"
import { useAiStepper } from "./use-ai-stepper"

interface UseAiSpeechBridgeProps {
  pageCount: number
  currentPage: number
  onPageSelect: (page: number) => void
  sendMessageRef: React.RefObject<((text: string) => Promise<void>) | undefined>
}

export function useAiSpeechBridge({
  pageCount,
  currentPage,
  onPageSelect,
  sendMessageRef,
}: UseAiSpeechBridgeProps) {

  const [speechEnabled, setSpeechEnabled] = useState(true)

  const handleVoiceResult = useCallback((text: string) => {
    if (text.trim() && sendMessageRef.current) {
      void sendMessageRef.current(text)
    }
  }, [sendMessageRef])

  const {
    isSupported: isVoiceSupported,
    isListening,
    isTranscribing,
    speechError,
    startListening,
    stopListening,
  } = useSpeechToText({ onResult: handleVoiceResult })

  const pendingStepsRef = useRef<Step[] | null>(null)

  const {
    isSpeakingLoading,
    isSpeaking,
    speakingText,
    speakingCharIndex,
    preload,
    speak,
    stopSpeaking,
  } = useTextToSpeech({
    onSpeakEnd: () => {
      console.debug("[QuesterSpeech] onSpeakEnd triggered.", {
        hasPendingSteps: !!pendingStepsRef.current,
        pendingStepsCount: pendingStepsRef.current?.length ?? 0,
      })
      if (pendingStepsRef.current && pendingStepsRef.current.length > 0) {
        console.debug("[QuesterSpeech] Starting stepper from pending steps.")
        startStepper(pendingStepsRef.current)
        pendingStepsRef.current = null
      }
    },
  })

  const handleSpeak = useCallback((text: string, messageSteps?: Step[]) => {
    console.debug("[QuesterSpeech] handleSpeak called", {
      textLength: text.length,
      hasSteps: !!messageSteps,
      stepsCount: messageSteps?.length ?? 0,
    })
    if (messageSteps && messageSteps.length > 0) {
      pendingStepsRef.current = messageSteps
      console.debug("[QuesterSpeech] Preloading step explanations...")
      for (const step of messageSteps) void preload(step.explanation)
    } else {
      pendingStepsRef.current = null
    }
    void speak(text)
  }, [speak, preload])

  const {
    steps,
    currentStepIndex,
    isAutoplayActive,
    autoplayProgress,
    isPageTurning,
    toggleAutoplay,
    nextStep,
    prevStep,
    exitStepper,
    startStepper: rawStartStepper,
  } = useAiStepper({
    pageCount,
    currentPage,
    onPageSelect,
    speak,
    stopSpeaking,
    isSpeaking,
    isSpeakingLoading,
    speechEnabled,
  })

  const startStepper = useCallback((messageSteps: Step[]) => {
    pendingStepsRef.current = null
    rawStartStepper(messageSteps)
  }, [rawStartStepper])

  const toggleListening = useCallback(() => {
    if (isListening) stopListening()
    else void startListening()
  }, [isListening, startListening, stopListening])

  return {
    speechEnabled,
    setSpeechEnabled,
    isVoiceSupported,
    isListening,
    isTranscribing,
    speechError,
    toggleListening,
    stopListening,
    handleSpeak,
    stopSpeaking,
    isSpeakingLoading,
    isSpeaking,
    speakingText,
    speakingCharIndex,
    preload,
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
