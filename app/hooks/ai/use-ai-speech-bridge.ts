import { useState, useCallback, useRef } from "react"
import type { Step } from "~/lib/db"
import { useSpeechToText } from "~/hooks/use-speech-to-text"
import { useTextToSpeech } from "~/hooks/use-text-to-speech"
import { useAiStepper } from "./use-ai-stepper"

interface UseAiSpeechBridgeProps {
  pageCount: number
  currentPage: number
  onPageSelect: (page: number) => void
  sendMessageRef: React.MutableRefObject<((text: string) => Promise<void>) | undefined>
}

export function useAiSpeechBridge({
  pageCount,
  currentPage,
  onPageSelect,
  sendMessageRef,
}: UseAiSpeechBridgeProps) {
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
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
      if (pendingStepsRef.current && pendingStepsRef.current.length > 0) {
        startStepper(pendingStepsRef.current)
        pendingStepsRef.current = null
      }
    },
  })

  const handleSpeak = useCallback((text: string, messageSteps?: Step[]) => {
    if (messageSteps && messageSteps.length > 0) {
      pendingStepsRef.current = messageSteps
      messageSteps.forEach((step) => preload(step.explanation))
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
    startStepper,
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
