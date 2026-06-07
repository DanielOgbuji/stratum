import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import type {
  PDFDocumentProxy,
  ResolvedOutlineItem,
} from "~/hooks/use-stratum-viewer"
import type { ChatSession, Step } from "~/lib/db"
import { db } from "~/lib/db"
import { useSpeechToText } from "~/hooks/use-speech-to-text"
import { useTextToSpeech } from "~/hooks/use-text-to-speech"
import { usePdfText } from "~/hooks/use-pdf-text"
import { useAiHistoryDb } from "~/hooks/ai/use-ai-history-db"
import { usePdfEmbeddings } from "~/hooks/ai/use-pdf-embeddings"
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
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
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
  const hasInitializedRef = useRef<string | null>(null)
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
    loadHistory,
    saveMessage,
    clearSessionHistory,
    loadSessions,
    createSession,
    deleteSession,
    renameSession,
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



  const createNewSession = useCallback(async () => {
    if (!documentFingerprint) return
    
    // If the current chat session has not been used, don't create a new one
    if (messages.length <= 1 && currentSessionId) {
      return
    }

    const title = `Chat Session ${sessions.length + 1}`
    const newSess = await createSession(documentFingerprint, title)
    setSessions((prev) => [newSess, ...prev])
    setCurrentSessionId(newSess.id)
    exitStepper()
  }, [documentFingerprint, sessions.length, messages.length, currentSessionId, createSession, exitStepper])

  const switchSession = useCallback((sessionId: string) => {
    setCurrentSessionId(sessionId)
    exitStepper()
  }, [exitStepper])

  const deleteSessionHandler = useCallback(async (sessionId: string) => {
    await deleteSession(sessionId)
    setSessions((prev) => {
      const nextSessions = prev.filter((s) => s.id !== sessionId)
      if (currentSessionId === sessionId) {
        if (nextSessions.length > 0) {
          setCurrentSessionId(nextSessions[0].id)
        } else {
          if (documentFingerprint) {
            createSession(documentFingerprint, "Chat Session 1").then((newSess) => {
              setSessions([newSess])
              setCurrentSessionId(newSess.id)
            })
          }
        }
      }
      return nextSessions
    })
    exitStepper()
  }, [currentSessionId, deleteSession, documentFingerprint, createSession, exitStepper])

  const renameSessionHandler = useCallback(async (sessionId: string, title: string) => {
    if (!title.trim()) return
    await renameSession(sessionId, title)
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, title, updatedAt: Date.now() } : s))
    )
  }, [renameSession])

  // Load sessions and migrate legacy chat logs
  useEffect(() => {
    if (!documentFingerprint) {
      setSessions([])
      setCurrentSessionId(null)
      hasInitializedRef.current = null
      setMessages([
        {
          role: "model",
          content:
            "Hello! I am Quester, your AI Assistant. Speak or type your question about the document, or ask me to turn pages.",
          timestamp: new Date(),
        },
      ])
      return
    }

    if (hasInitializedRef.current === documentFingerprint) {
      return
    }
    hasInitializedRef.current = documentFingerprint

    const initSessions = async () => {
      try {
        const legacyRecords = await db.chatHistory
          .where("documentId")
          .equals(documentFingerprint)
          .toArray()
        const unassigned = legacyRecords.filter((m) => !m.sessionId)
        if (unassigned.length > 0) {
          for (const msg of unassigned) {
            if (msg.id !== undefined) {
              await db.chatHistory.update(msg.id, { sessionId: documentFingerprint })
            }
          }
        }
      } catch (err) {
        console.error("Migration failed:", err)
      }

      let existingSessions = await loadSessions(documentFingerprint)

      // Clean up empty duplicate "Chat Session 1" sessions that may exist in DB
      const defaultTitle = "Chat Session 1"
      const defaultSessions = existingSessions.filter((s) => s.title === defaultTitle)
      if (defaultSessions.length > 1) {
        let hasKeptDefault = false
        for (const sess of existingSessions) {
          if (sess.title === defaultTitle) {
            const msgCount = await db.chatHistory.where("sessionId").equals(sess.id).count()
            const isOfficial = sess.id === documentFingerprint
            if (isOfficial || msgCount > 0 || !hasKeptDefault) {
              hasKeptDefault = true
            } else {
              await deleteSession(sess.id)
            }
          }
        }
        existingSessions = await loadSessions(documentFingerprint)
      }

      let activeSession: ChatSession
      if (existingSessions.length === 0) {
        activeSession = await createSession(documentFingerprint, defaultTitle, documentFingerprint)
        setSessions([activeSession])
      } else {
        activeSession = existingSessions[0]
        setSessions(existingSessions)
      }
      setCurrentSessionId(activeSession.id)
    }

    initSessions()
  }, [documentFingerprint, loadSessions, createSession, deleteSession])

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
        }

        // Auto-request images and retry
        if (responseJson.requestImage && responseJson.requestImage.page) {
          const requestedPage = responseJson.requestImage.page
          if (
            !pagesToCapture.includes(requestedPage) &&
            requestedPage >= 1 &&
            requestedPage <= pageCount
          ) {
            // Log status message to the UI chat
            setMessages((prev) => [
              ...prev,
              {
                role: "model",
                content: `*(Quester requested page ${requestedPage} image for visual inspection: "${responseJson.requestImage?.reason}". Rendering page...)*`,
                timestamp: new Date(),
              },
            ])

            try {
              // Capture requested page screenshot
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

              // Append new visual context to retry contents
              const retryVisualParts = [...visualParts, newVisualPart]
              const retryContents = createGeminiContents(messages, text)
              const lastRetryContent = retryContents[retryContents.length - 1]
              if (lastRetryContent && lastRetryContent.role === "user") {
                lastRetryContent.parts.push(...retryVisualParts)
              }

              const retryResponse = await fetchGeminiContent({
                method: "POST",
                body: {
                  contents: retryContents,
                  systemInstruction: {
                    parts: [{ text: systemInstruction }],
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
                }
              }
            } catch (err) {
              console.error("Visual auto-retry failed:", err)
            }
          }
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
