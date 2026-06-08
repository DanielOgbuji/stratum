import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import type {
  PDFDocumentProxy,
  ResolvedOutlineItem,
} from "~/hooks/use-stratum-viewer"
import type { Step } from "~/lib/db"
import { useSpeechToText } from "~/hooks/use-speech-to-text"
import { useTextToSpeech } from "~/hooks/use-text-to-speech"
import { usePdfText } from "~/hooks/viewer/use-pdf-text"
import { useAiHistoryDb } from "~/hooks/ai/use-ai-history-db"
import { usePdfEmbeddings } from "~/hooks/ai/use-pdf-embeddings"
import { useChatSessions } from "~/hooks/ai/use-chat-sessions"
import { renderPageToPng } from "~/hooks/viewer/use-pdf-page-thumbnail"
import {
  assertGeminiApiKeys,
  fetchGeminiContent,
  getActiveAiInfo,
} from "~/lib/ai/gemini-client"
import {
  buildAnswerSystemInstruction,
  createGeminiContents,
  sanitizeJsonString,
} from "~/lib/ai/quester-prompts"
import { useAiStepper } from "./use-ai-stepper"
import { gatherChatContext } from "~/lib/ai/chat-context"

export type { Step }

export function isMathQuery(text: string): boolean {
  const mathKeywords = [
    "equation", "formula", "math", "solve", "calculus", "theorem", "integral", "integrate", "integration",
    "derivative", "matrix", "vector", "function", "variable", "sum", "fraction", "algebra"
  ]
  const textLower = text.toLowerCase()
  const hasKeyword = mathKeywords.some((keyword) => textLower.includes(keyword))
  const hasMathSymbol = /[\^\\+\-*\/=_]/.test(text)
  return hasKeyword || hasMathSymbol
}

interface Message {
  role: "user" | "model"
  content: string
  timestamp: Date
  steps?: Step[]
  model?: string
  keyName?: string
  sources?: { page: number; hasImage: boolean }[]
}

interface UseAiChatStateProps {
  pdfDocument: PDFDocumentProxy | null
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  onPageSelect: (page: number) => void
  documentFingerprint: string | null
}

export function useAiChatState({
  pdfDocument,
  currentPage,
  pageCount,
  outline,
  onPageSelect,
  documentFingerprint,
}: UseAiChatStateProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [inputText, setInputText] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [speechEnabled, setSpeechEnabled] = useState(true)

  const [activeVisualPages, setActiveVisualPages] = useState<number[]>([])
  const [referencedPages, setReferencedPages] = useState<number[]>([])

  const {
    isIndexing: isEmbeddingIndexing,
    indexedCount: embeddingIndexedCount,
    totalCount: embeddingTotalCount,
    searchVectors,
  } = usePdfEmbeddings(pdfDocument, documentFingerprint)

  const toggleVisualPage = useCallback((pageNum: number) => {
    setActiveVisualPages((prev) =>
      prev.includes(pageNum)
        ? prev.filter((p) => p !== pageNum)
        : [...prev, pageNum]
    )
  }, [])

  const removeReferencedPage = useCallback((pageNum: number) => {
    setReferencedPages((prev) => prev.filter((p) => p !== pageNum))
  }, [])

  // Stepper & Autoplay states
  const [pinnedPages, setPinnedPages] = useState<number[]>([])
  const sendMessageRef = useRef<((text: string) => Promise<void>) | undefined>(
    undefined
  )

  // Speech Handlers
  const handleVoiceResult = useCallback((text: string) => {
    if (text.trim() && sendMessageRef.current) {
      sendMessageRef.current(text)
    }
  }, [])

  const {
    isSupported: isVoiceSupported,
    isListening,
    isTranscribing,
    speechError,
    startListening,
    stopListening,
  } = useSpeechToText({
    onResult: handleVoiceResult,
  })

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
      messageSteps.forEach((step) => {
        preload(step.explanation)
      })
    } else {
      pendingStepsRef.current = null
    }
    speak(text)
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

  const {
    sessions,
    currentSessionId,
    createNewSession,
    switchSession,
    deleteSessionHandler,
    renameSessionHandler,
  } = useChatSessions({
    documentFingerprint,
    messages,
    onSessionChange: exitStepper,
  })

  const {
    loadHistory,
    saveMessage,
    clearSessionHistory,
  } = useAiHistoryDb()
  const { extractPageText, searchPages } = usePdfText(pdfDocument)

  // Preload audio for all steps to make playback smooth and instant
  useEffect(() => {
    if (steps && steps.length > 0) {
      steps.forEach((step) => {
        preload(step.explanation)
      })
    }
  }, [steps, preload])

  // Preload audio for the latest model message
  useEffect(() => {
    const lastMsg = messages[messages.length - 1]
    if (lastMsg && lastMsg.role === "model") {
      preload(lastMsg.content)
    }
  }, [messages, preload])

  // Pin Page Helpers
  const togglePinPage = useCallback((pageNum: number) => {
    setPinnedPages((prev) => {
      if (prev.includes(pageNum)) {
        return prev.filter((p) => p !== pageNum)
      } else {
        return [...prev, pageNum]
      }
    })
  }, [])

  // Load message logs when active session changes
  useEffect(() => {
    if (!currentSessionId) return

    loadHistory(currentSessionId).then((history) => {
      if (history.length > 0) {
        setMessages(
          history.map((h) => ({
            role: h.role,
            content: h.content,
            timestamp: new Date(h.timestamp),
            model: h.model,
            keyName: h.keyName,
            sources: h.sources,
            steps: h.steps,
          }))
        )
      } else {
        setMessages([
          {
            role: "model",
            content:
              "Hello! I am Quester, your AI Assistant. Speak or type your question about the document, or ask me to turn pages.",
            timestamp: new Date(),
          },
        ])
      }
    })
  }, [currentSessionId, loadHistory])

  // Handles sending message to proxy route
  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isLoading) return
      if (!documentFingerprint) return

      // Stop active stepper session when new query begins
      exitStepper()

      // Save user message to IndexedDB and state
      if (currentSessionId) {
        await saveMessage(documentFingerprint, currentSessionId, "user", text)
      }
      const userMessage: Message = {
        role: "user",
        content: text,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, userMessage])
      setInputText("")
      setIsLoading(true)

      try {
        assertGeminiApiKeys()
        const {
          uniquePages,
          contextText,
          visualParts,
          filteredOutline,
          pagesToCapture,
        } = await gatherChatContext({
          text,
          currentPage,
          pageCount,
          outline,
          pinnedPages,
          activeVisualPages,
          embeddingIndexedCount,
          embeddingTotalCount,
          searchVectors,
          extractPageText,
          searchPages,
          pdfDocument,
        })

        setReferencedPages(uniquePages)

        // Reset manual pinned pages and active visual pages lists after sending query
        setPinnedPages([])
        setActiveVisualPages([])

        // 4. Main LLM Generation Call
        const contents = createGeminiContents(messages, text)
        const lastContent = contents[contents.length - 1]
        if (lastContent && lastContent.role === "user") {
          lastContent.parts.push(...visualParts)
        }

        const systemInstruction = buildAnswerSystemInstruction({
          currentPage,
          pageCount,
          outline: filteredOutline,
          contextText,
        })

        const response = await fetchGeminiContent({
          method: "POST",
          body: {
            contents,
            systemInstruction: {
              parts: [{ text: systemInstruction }],
            },
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.4,
            },
          },
        })

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(
            `Gemini API error: ${response.statusText}. Details: ${errorText}`
          )
        }

        const data = (await response.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[]
        }
        const textResponse =
          data.candidates?.[0]?.content?.parts?.[0]?.text || "{}"
        let responseJson = JSON.parse(sanitizeJsonString(textResponse)) as {
          text: string
          steps?: Step[]
          requestImage?: { page: number; reason: string }
          requestPages?: { pages: number[]; reason: string }
        }

        // Auto-request images/pages and retry
        let retryCount = 0
        const maxRetries = 2
        let currentSystemInstruction = systemInstruction
        const currentVisualParts = [...visualParts]
        let currentContextText = contextText

        while (retryCount < maxRetries) {
          let needRetry = false
          let statusMessage = ""

          // 1. Check if we need to request pages
          let newPages: number[] = []
          if (responseJson.requestPages && Array.isArray(responseJson.requestPages.pages)) {
            newPages = responseJson.requestPages.pages.filter(
              (p) => p >= 1 && p <= pageCount && !uniquePages.includes(p)
            )
            if (newPages.length > 0) {
              needRetry = true
              statusMessage += `*(Quester requested page(s) ${newPages.join(", ")} text for context: "${responseJson.requestPages.reason}". Fetching text...)*\n`
            }
          }

          // 2. Check if we need to request images
          let newImagePages: number[] = []
          if (responseJson.requestImage && responseJson.requestImage.page) {
            const requestedPage = responseJson.requestImage.page
            if (
              !pagesToCapture.includes(requestedPage) &&
              requestedPage >= 1 &&
              requestedPage <= pageCount
            ) {
              newImagePages.push(requestedPage)
              needRetry = true
              statusMessage += `*(Quester requested page ${requestedPage} image for visual inspection: "${responseJson.requestImage.reason}". Rendering page...)*\n`
            }
          }

          if (!needRetry) {
            break
          }

          // Log status message to the UI chat
          setMessages((prev) => [
            ...prev,
            {
              role: "model",
              content: statusMessage.trim(),
              timestamp: new Date(),
            },
          ])

          try {
            // Fetch text contents if requested
            if (newPages.length > 0) {
              const newContexts = await Promise.all(
                newPages.map(async (pageNum) => {
                  const pageText = await extractPageText(pageNum)
                  if (pageText) {
                    const outlineTitle =
                      outline?.find((o) => o.pageNumber === pageNum)?.title || `Page ${pageNum}`
                    return `[Page ${pageNum} (TOC Section: "${outlineTitle}")]\n${pageText}`
                  }
                  return null
                })
              ).then((results) => results.filter((res): res is string => res !== null))

              uniquePages.push(...newPages)
              currentContextText = currentContextText
                ? `${currentContextText}\n\n${newContexts.join("\n\n")}`
                : newContexts.join("\n\n")

              // Update referencedPages so UI displays them
              setReferencedPages([...uniquePages])

              // Rebuild system instruction with updated context text
              currentSystemInstruction = buildAnswerSystemInstruction({
                currentPage,
                pageCount,
                outline: filteredOutline,
                contextText: currentContextText,
              })
            }

            // Render screenshots if requested
            if (newImagePages.length > 0) {
              for (const requestedPage of newImagePages) {
                const requestedDataUrl = await renderPageToPng(
                  pdfDocument!,
                  requestedPage
                )
                const requestedBase64 = requestedDataUrl.split(",")[1]
                const newVisualPart = {
                  inlineData: {
                    mimeType: "image/png",
                    data: requestedBase64,
                  },
                }
                currentVisualParts.push(newVisualPart)
                pagesToCapture.push(requestedPage)
              }
            }

            // Append new visual/context to retry contents
            const retryContents = createGeminiContents(messages, text)
            const lastRetryContent = retryContents[retryContents.length - 1]
            if (lastRetryContent && lastRetryContent.role === "user") {
              lastRetryContent.parts.push(...currentVisualParts)
            }

            const retryResponse = await fetchGeminiContent({
              method: "POST",
              body: {
                contents: retryContents,
                systemInstruction: {
                  parts: [{ text: currentSystemInstruction }],
                },
                generationConfig: {
                  responseMimeType: "application/json",
                  temperature: 0.4,
                },
              },
            })

            if (retryResponse.ok) {
              const retryData = (await retryResponse.json()) as {
                candidates?: { content?: { parts?: { text?: string }[] } }[]
              }
              const retryTextResponse =
                retryData.candidates?.[0]?.content?.parts?.[0]?.text || "{}"
              responseJson = JSON.parse(sanitizeJsonString(retryTextResponse)) as {
                text: string
                steps?: Step[]
                requestImage?: { page: number; reason: string }
                requestPages?: { pages: number[]; reason: string }
              }
            } else {
              break
            }
          } catch (err) {
            console.error("Auto-retry failed:", err)
            break
          }

          retryCount++
        }

        // 5. Save model reply to DB and state
        const activeAiInfo = getActiveAiInfo()
        const sources = uniquePages.map((pageNum) => ({
          page: pageNum,
          hasImage: pagesToCapture.includes(pageNum),
        }))

        if (currentSessionId) {
          await saveMessage(
            documentFingerprint,
            currentSessionId,
            "model",
            responseJson.text,
            activeAiInfo.model,
            activeAiInfo.keyName,
            sources,
            responseJson.steps
          )
        }
        const aiMessage: Message = {
          role: "model",
          content: responseJson.text || "I was unable to answer that.",
          timestamp: new Date(),
          steps: responseJson.steps,
          model: activeAiInfo.model,
          keyName: activeAiInfo.keyName,
          sources,
        }
        setMessages((prev) => [...prev, aiMessage])

        // 6. Initialize Stepper State if steps are returned
        if (responseJson.steps && responseJson.steps.length > 0) {
          if (speechEnabled) {
            handleSpeak(responseJson.text, responseJson.steps)
          } else {
            startStepper(responseJson.steps)
          }
        } else if (speechEnabled) {
          // Fallback to reading the full response text if no steps
          handleSpeak(responseJson.text)
        }
      } catch (error) {
        console.error("AI chat failed:", error)
        setMessages((prev) => [
          ...prev,
          {
            role: "model",
            content:
              "Sorry, I encountered an error communicating with the server.",
            timestamp: new Date(),
          },
        ])
      } finally {
        setIsLoading(false)
      }
    },
    [
      messages,
      currentPage,
      pageCount,
      outline,
      documentFingerprint,
      speechEnabled,
      saveMessage,
      extractPageText,
      searchPages,
      pinnedPages,
      exitStepper,
      startStepper,
      handleSpeak,
      currentSessionId,
      activeVisualPages,
      embeddingIndexedCount,
      embeddingTotalCount,
      searchVectors,
      pdfDocument,
    ]
  )

  // Keep sendMessageRef updated for useSpeech callback closure
  sendMessageRef.current = sendMessage

  // Clear chat log
  const clearChat = useCallback(async () => {
    if (!currentSessionId) return
    await clearSessionHistory(currentSessionId)
    exitStepper()
    stopSpeaking()
    stopListening()
    setMessages([
      {
        role: "model",
        content: "Chat history cleared. How can I help you today?",
        timestamp: new Date(),
      },
    ])
  }, [
    currentSessionId,
    clearSessionHistory,
    stopSpeaking,
    stopListening,
    exitStepper,
  ])

  // Preset commands
  const quickAction = useCallback(
    async (type: "page" | "outline") => {
      if (isLoading) return
      const prompt =
        type === "page"
          ? `Summarize page ${currentPage} of the document.`
          : "Give me an overview of the table of contents and structure of this document."
      await sendMessage(prompt)
    },
    [currentPage, isLoading, sendMessage]
  )

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening()
    } else {
      startListening()
    }
  }, [isListening, startListening, stopListening])

  // Derived active highlight query
  const activeHighlight = useMemo(() => {
    return steps.length > 0 && steps[currentStepIndex]?.highlight
      ? {
          text: steps[currentStepIndex].highlight,
          page: steps[currentStepIndex].page,
        }
      : null
  }, [steps, currentStepIndex])

  return {
    messages,
    inputText,
    setInputText,
    isLoading,
    speechEnabled,
    setSpeechEnabled,
    isVoiceSupported,
    isListening,
    isTranscribing,
    speechError,
    toggleListening,
    sendMessage,
    clearChat,
    quickAction,
    activeHighlight,
    speak: handleSpeak,
    stopSpeaking,
    stopListening,
    isSpeakingLoading,
    isSpeaking,
    speakingText,
    speakingCharIndex,
    // Session states and actions
    sessions,
    currentSessionId,
    createNewSession,
    switchSession,
    deleteSession: deleteSessionHandler,
    renameSession: renameSessionHandler,
    // Stepper exports
    pinnedPages,
    togglePinPage,
    steps,
    currentStepIndex,
    isAutoplayActive,
    autoplayProgress,
    nextStep,
    prevStep,
    toggleAutoplay,
    exitStepper,
    startStepper,
    // Visual Context & Embedding indexer
    activeVisualPages,
    toggleVisualPage,
    referencedPages,
    isEmbeddingIndexing,
    embeddingIndexedCount,
    embeddingTotalCount,
    removeReferencedPage,
  }
}


