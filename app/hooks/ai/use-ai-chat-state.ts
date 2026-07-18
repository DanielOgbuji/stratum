import { useRef, useCallback, useEffect, useState } from "react"
import type {
  PDFDocumentProxy,
  ResolvedOutlineItem,
} from "~/hooks/use-stratum-viewer"
import type { Step } from "~/lib/db"
import { useAiSpeechBridge } from "./use-ai-speech-bridge"
import { useAiMessages } from "./use-ai-messages"
import { useAiHighlightResolver } from "./use-ai-highlight-resolver"

export type { Step }

export function isMathQuery(text: string): boolean {
  const mathKeywords = [
    "equation", "formula", "math", "solve", "calculus", "theorem", "integral", "integrate", "integration",
    "derivative", "matrix", "vector", "function", "variable", "sum", "fraction", "algebra"
  ]
  const textLower = text.toLowerCase()
  const hasKeyword = mathKeywords.some((keyword) => textLower.includes(keyword))
  const hasMathSymbol = /[\^\\+\-*/=_]/.test(text)
  return hasKeyword || hasMathSymbol
}

interface UseAiChatStateProps {
  pdfDocument: PDFDocumentProxy | null
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  onPageSelect: (page: number) => void
  documentFingerprint: string | null
  searchDocument?: (query: string) => Promise<{ page: number; hits: number }[]>
  onRestoreContextSnippets?: (snippets: { page: number; text: string }[]) => void
}

export function useAiChatState({
  pdfDocument,
  currentPage,
  pageCount,
  outline,
  onPageSelect,
  documentFingerprint,
  searchDocument,
  onRestoreContextSnippets,
}: UseAiChatStateProps) {
  const sendMessageRef = useRef<((text: string) => Promise<void>) | undefined>(undefined)

  const speech = useAiSpeechBridge({
    pageCount,
    currentPage,
    onPageSelect,
    sendMessageRef,
  })

  const [replyLevel, setReplyLevel] = useState<"default" | "high" | "max">("default")

  const messages = useAiMessages({
    pdfDocument,
    currentPage,
    pageCount,
    outline,
    onPageSelect,
    documentFingerprint,
    speechEnabled: speech.speechEnabled,
    onSpeakResponse: speech.handleSpeak,
    exitStepper: speech.exitStepper,
    startStepper: speech.startStepper,
    searchDocument,
    replyLevel,
    onRestoreContextSnippets,
  })

  useEffect(() => {
    sendMessageRef.current = messages.sendMessage
  }, [messages.sendMessage])

  const highlight = useAiHighlightResolver({
    steps: speech.steps,
    currentStepIndex: speech.currentStepIndex,
    currentPage,
  })

  useEffect(() => {
    if (speech.steps.length > 0) {
      for (const s of speech.steps) void speech.preload(s.explanation)
    }
  }, [speech, speech.steps, speech.preload])

  useEffect(() => {
    const lastMsg = messages.messages[messages.messages.length - 1]
    if (lastMsg?.role === "model") {
      void speech.preload(lastMsg.content)
    }
  }, [messages, messages.messages, speech, speech.preload])

  const clearChat = useCallback(async () => {
    speech.exitStepper()
    speech.stopSpeaking()
    speech.stopListening()
    await messages.clearMessages()
  }, [messages, speech])

  return {
    messages: messages.messages,
    inputText: messages.inputText,
    setInputText: messages.setInputText,
    isLoading: messages.isLoading,
    speechEnabled: speech.speechEnabled,
    setSpeechEnabled: speech.setSpeechEnabled,
    isVoiceSupported: speech.isVoiceSupported,
    isListening: speech.isListening,
    isTranscribing: speech.isTranscribing,
    speechError: speech.speechError,
    toggleListening: speech.toggleListening,
    sendMessage: messages.sendMessage,
    revertToMessage: messages.revertToMessage,
    clearChat,
    quickAction: messages.quickAction,
    abortGeneration: messages.abortGeneration,
    activeHighlight: highlight.activeHighlight,
    highlightCoords: highlight.highlightCoords,
    speak: speech.handleSpeak,
    stopSpeaking: speech.stopSpeaking,
    stopListening: speech.stopListening,
    isSpeakingLoading: speech.isSpeakingLoading,
    isSpeaking: speech.isSpeaking,
    speakingText: speech.speakingText,
    speakingCharIndex: speech.speakingCharIndex,
    sessions: messages.sessions,
    currentSessionId: messages.currentSessionId,
    createNewSession: messages.createNewSession,
    switchSession: messages.switchSession,
    deleteSession: messages.deleteSession,
    renameSession: messages.renameSession,
    pinnedPages: messages.pinnedPages,
    togglePinPage: messages.togglePinPage,
    steps: speech.steps,
    currentStepIndex: speech.currentStepIndex,
    isAutoplayActive: speech.isAutoplayActive,
    autoplayProgress: speech.autoplayProgress,
    isPageTurning: speech.isPageTurning,
    nextStep: speech.nextStep,
    prevStep: speech.prevStep,
    toggleAutoplay: speech.toggleAutoplay,
    exitStepper: speech.exitStepper,
    startStepper: speech.startStepper,
    activeVisualPages: messages.activeVisualPages,
    toggleVisualPage: messages.toggleVisualPage,
    referencedPages: messages.referencedPages,
    removeReferencedPage: messages.removeReferencedPage,
    searchPages: messages.searchPages,
    extractPageText: messages.extractPageText,
    replyLevel,
    setReplyLevel,
    indexingProgress: messages.indexingProgress,
    indexingComplete: messages.indexingComplete,
  }
}
