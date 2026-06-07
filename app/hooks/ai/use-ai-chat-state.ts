import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import type {
  PDFDocumentProxy,
  ResolvedOutlineItem,
} from "~/hooks/use-stratum-viewer"
import type { ChatSession, Step } from "~/lib/db"
import { db } from "~/lib/db"
import { useSpeech } from "~/hooks/use-speech"
import { usePdfText } from "~/hooks/use-pdf-text"
import { useAiHistoryDb } from "~/hooks/ai/use-ai-history-db"
import { usePdfEmbeddings } from "~/hooks/ai/use-pdf-embeddings"
import { renderPageToPng } from "~/hooks/use-pdf-page-thumbnail"
import {
  assertGeminiApiKeys,
  fetchGeminiContent,
  getActiveAiInfo,
} from "~/lib/ai/gemini-client"
import {
  buildAnswerSystemInstruction,
  buildPlannerPrompt,
  createGeminiContents,
  normalizePagesToFetch,
  parsePinnedPageMentions,
  sanitizeJsonString,
  filterOutlineTree,
} from "~/lib/ai/quester-prompts"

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
  const [steps, setSteps] = useState<Step[]>([])
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const [isAutoplayActive, setIsAutoplayActive] = useState(false)
  const [autoplayProgress, setAutoplayProgress] = useState(0)
  const [isSpeakingActive, setIsSpeakingActive] = useState(false)
  const [isPageTurning, setIsPageTurning] = useState(false)

  const lastNavigatedStepIndexRef = useRef<number | null>(null)
  const lastSpokenStepIndexRef = useRef<number | null>(null)
  const hasInitializedRef = useRef<string | null>(null)
  const pageTurnTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const stepsRef = useRef<Step[]>([])
  stepsRef.current = steps
  const currentStepIndexRef = useRef(currentStepIndex)
  currentStepIndexRef.current = currentStepIndex
  const isAutoplayActiveRef = useRef(isAutoplayActive)
  isAutoplayActiveRef.current = isAutoplayActive
  const isSpeakingActiveRef = useRef(isSpeakingActive)
  isSpeakingActiveRef.current = isSpeakingActive

  const progressTimerRef = useRef<NodeJS.Timeout | null>(null)
  const sendMessageRef = useRef<((text: string) => Promise<void>) | undefined>(
    undefined
  )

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

  // Speech Handlers
  const handleVoiceResult = useCallback((text: string) => {
    if (text.trim() && sendMessageRef.current) {
      sendMessageRef.current(text)
    }
  }, [])

  const handleSpeakEnd = useCallback(() => {
    setIsSpeakingActive(false)
  }, [])

  const {
    isSupported: isVoiceSupported,
    isListening,
    isTranscribing,
    speechError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    preload,
    isSpeakingLoading,
    isSpeaking,
    speakingText,
  } = useSpeech({
    onResult: handleVoiceResult,
    onSpeakEnd: handleSpeakEnd,
  })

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

  // Stepper navigation controls
  const toggleAutoplay = useCallback(() => {
    setIsAutoplayActive((prev) => {
      const next = !prev
      if (!next) {
        stopSpeaking()
        setIsSpeakingActive(false)
      } else {
        if (steps[currentStepIndex]) {
          setIsSpeakingActive(true)
          speak(steps[currentStepIndex].explanation)
        }
      }
      return next
    })
  }, [steps, currentStepIndex, speak, stopSpeaking])

  const nextStep = useCallback(() => {
    setIsAutoplayActive(false)
    stopSpeaking()
    setIsSpeakingActive(false)
    if (currentStepIndex < steps.length - 1) {
      setCurrentStepIndex((prev) => prev + 1)
    }
  }, [currentStepIndex, steps.length, stopSpeaking])

  const prevStep = useCallback(() => {
    setIsAutoplayActive(false)
    stopSpeaking()
    setIsSpeakingActive(false)
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1)
    }
  }, [currentStepIndex, stopSpeaking])

  const exitStepper = useCallback(() => {
    setIsAutoplayActive(false)
    stopSpeaking()
    setIsSpeakingActive(false)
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

  const startStepper = useCallback((messageSteps: Step[]) => {
    if (!messageSteps || messageSteps.length === 0) return
    setIsAutoplayActive(false)
    stopSpeaking()
    setIsSpeakingActive(false)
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
  }, [stopSpeaking])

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
        const typedPinnedPages = parsePinnedPageMentions(text, pageCount)
        const mergedPinnedPages = Array.from(
          new Set([...pinnedPages, ...typedPinnedPages])
        )

        // 1. Run local semantic search first
        const semanticPages = await searchVectors(text)

        // Check if indexing is sufficiently progressed (>= 50%) to use outline filtering
        const isFullyIndexed =
          (embeddingIndexedCount / (embeddingTotalCount || 1)) >= 0.5

        const filteredOutline = isFullyIndexed
          ? filterOutlineTree(outline, semanticPages)
          : outline

        // 2. Retrieval Planner Step
        let plannerPages: number[] = []
        try {
          const plannerPrompt = buildPlannerPrompt({
            text,
            currentPage,
            outline: filteredOutline,
            semanticMatches: isFullyIndexed ? semanticPages : [],
          })

          const plannerResponse = await fetchGeminiContent({
            method: "POST",
            body: {
              contents: [{ role: "user", parts: [{ text: plannerPrompt }] }],
              systemInstruction: {
                parts: [
                  {
                    text: "You are a retrieval planner. Output valid JSON matching the schema only.",
                  },
                ],
              },
              generationConfig: {
                responseMimeType: "application/json",
                temperature: 0.1,
              },
            },
          })

          if (plannerResponse.ok) {
            const plannerData = await plannerResponse.json()
            const plannerText =
              plannerData.candidates?.[0]?.content?.parts?.[0]?.text || "{}"
            const parsedPlanner = JSON.parse(plannerText) as {
              pagesToFetch?: number[]
            }
            if (Array.isArray(parsedPlanner.pagesToFetch)) {
              plannerPages = parsedPlanner.pagesToFetch
            }
          }
        } catch (err) {
          console.error(
            "Gemini planner failed, falling back to keyword search:",
            err
          )
          plannerPages = await searchPages(text)
        }

        // Prioritized Merge: 1. Pinned Pages -> 2. Semantic Vector Pages -> 3. Planner Pages
        const pagesToFetch: number[] = []

        mergedPinnedPages.forEach((p) => {
          if (!pagesToFetch.includes(p)) {
            pagesToFetch.push(p)
          }
        })

        semanticPages.forEach((p) => {
          if (!pagesToFetch.includes(p)) {
            pagesToFetch.push(p)
          }
        })

        plannerPages.forEach((p) => {
          if (!pagesToFetch.includes(p)) {
            pagesToFetch.push(p)
          }
        })

        setReferencedPages(pagesToFetch)

        // 3. Gather context texts for retrieved pages
        const uniquePages = normalizePagesToFetch(pagesToFetch, pageCount)
        const extraContexts = await Promise.all(
          uniquePages.map(async (pageNum) => {
            const pageText = await extractPageText(pageNum)
            if (pageText) {
              const outlineTitle =
                outline?.find((o) => o.pageNumber === pageNum)?.title ||
                `Page ${pageNum}`
              return `[Page ${pageNum} (TOC Section: "${outlineTitle}")]\n${pageText}`
            }
            return null
          })
        ).then((results) =>
          results.filter((res): res is string => res !== null)
        )

        let contextText = ""
        if (extraContexts.length > 0) {
          contextText += extraContexts.join("\n\n")
        }

        // Render screenshots of the current page and explicitly enabled pages
        // If query is math-related, auto-capture all retrieved context pages
        const isMath = isMathQuery(text)
        const pagesToCapture = Array.from(
          new Set([
            currentPage,
            ...activeVisualPages,
            ...(isMath ? uniquePages : []),
          ])
        )
        const visualParts = await Promise.all(
          pagesToCapture.map(async (pageNum) => {
            try {
              const dataUrl = await renderPageToPng(pdfDocument!, pageNum)
              const base64Data = dataUrl.split(",")[1]
              return {
                inlineData: {
                  mimeType: "image/png",
                  data: base64Data,
                },
              }
            } catch (error) {
              console.error(
                `Failed to capture visual for page ${pageNum}:`,
                error
              )
              return null
            }
          })
        ).then((parts) =>
          parts.filter(
            (p): p is { inlineData: { mimeType: string; data: string } } =>
              p !== null
          )
        )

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
          setSteps(responseJson.steps)
          setCurrentStepIndex(0)
          setIsAutoplayActive(true)
        } else if (speechEnabled) {
          // Fallback to reading the full response text if no steps
          speak(responseJson.text)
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
      speak,
    ]
  )

  // Keep sendMessageRef updated for useSpeech callback closure
  sendMessageRef.current = sendMessage

  // Handle countdown progress and autoplay transitions
  useEffect(() => {
    if (
      !isAutoplayActive ||
      isSpeakingActive ||
      isPageTurning ||
      steps.length === 0
    ) {
      setAutoplayProgress(0)
      if (progressTimerRef.current) {
        clearInterval(progressTimerRef.current)
        progressTimerRef.current = null
      }
      return
    }

    const durationMs = 3000
    const intervalMs = 100
    let elapsedMs = 0

    progressTimerRef.current = setInterval(() => {
      elapsedMs += intervalMs
      const pct = Math.min(100, (elapsedMs / durationMs) * 100)
      setAutoplayProgress(pct)

      if (elapsedMs >= durationMs) {
        clearInterval(progressTimerRef.current!)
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

    return () => {
      if (progressTimerRef.current) {
        clearInterval(progressTimerRef.current)
        progressTimerRef.current = null
      }
    }
  }, [
    isAutoplayActive,
    isSpeakingActive,
    isPageTurning,
    steps,
    currentStepIndex,
  ])

  // Process and load the active step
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
    const isTargetPageReached = currentPage === step.page || !isPageTurning

    if (isTargetPageReached) {
      if (pageTurnTimeoutRef.current) {
        clearTimeout(pageTurnTimeoutRef.current)
        pageTurnTimeoutRef.current = null
      }

      // If we haven't spoken yet for this step, trigger speech
      if (lastSpokenStepIndexRef.current !== currentStepIndex) {
        lastSpokenStepIndexRef.current = currentStepIndex
        setIsPageTurning(false)
        if (speechEnabled) {
          setIsSpeakingActive(true)
          speak(step.explanation)
        } else {
          setIsSpeakingActive(false)
        }
      }
    }

    return () => {
      // Clean up timeout if hook is unmounted or step changes
      if (pageTurnTimeoutRef.current) {
        clearTimeout(pageTurnTimeoutRef.current)
        pageTurnTimeoutRef.current = null
      }
    }
  }, [
    currentStepIndex,
    steps,
    currentPage,
    isPageTurning,
    speechEnabled,
    speak,
    onPageSelect,
    pageCount,
  ])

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
    speak,
    stopSpeaking,
    stopListening,
    isSpeakingLoading,
    isSpeaking,
    speakingText,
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
