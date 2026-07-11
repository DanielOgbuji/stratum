import { useState, useEffect, useCallback, useRef } from "react"
import type {
  PDFDocumentProxy,
  ResolvedOutlineItem,
} from "~/hooks/use-stratum-viewer"
import { db, type Step } from "~/lib/db"
import { usePdfText } from "~/hooks/viewer/use-pdf-text"
import {
  loadHistory,
  saveMessage,
  clearSessionHistory,
} from "~/lib/ai-history-db"
import { useChatSessions } from "~/hooks/ai/use-chat-sessions"
import { renderPageToPng } from "~/lib/pdf-render"
import {
  assertGeminiApiKeys,
  fetchGeminiContent,
  getActiveAiInfo,
} from "~/lib/ai/gemini-client"
import {
  buildAnswerSystemInstruction,
  createGeminiContents,
  sanitizeJsonString,
  compressMessages,
  filterOutlineTree,
} from "~/lib/ai/quester-prompts"
import { gatherChatContext, executeSearchRetrieval } from "~/lib/ai/chat-context"

interface Message {
  id?: number
  role: "user" | "model"
  content: string
  timestamp: Date
  steps?: Step[]
  model?: string
  keyName?: string
  sources?: { page: number; hasImage: boolean }[]
}

interface UseAiMessagesProps {
  pdfDocument: PDFDocumentProxy | null
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  onPageSelect: (page: number) => void
  documentFingerprint: string | null
  speechEnabled: boolean
  onSpeakResponse: (text: string, steps?: Step[]) => void
  exitStepper: () => void
  startStepper: (steps: Step[]) => void
  searchDocument?: (query: string) => Promise<{ page: number; hits: number }[]>
}

export function useAiMessages({
  pdfDocument,
  currentPage,
  pageCount,
  outline,
  onPageSelect: _onPageSelect,
  documentFingerprint,
  speechEnabled,
  onSpeakResponse,
  exitStepper,
  startStepper,
  searchDocument,
}: UseAiMessagesProps) {
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [messages, setMessages] = useState<Message[]>([])
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [inputText, setInputText] = useState("")
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [isLoading, setIsLoading] = useState(false)
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [activeVisualPages, setActiveVisualPages] = useState<number[]>([])
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [referencedPages, setReferencedPages] = useState<number[]>([])
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [pinnedPages, setPinnedPages] = useState<number[]>([])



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

  const { extractPageText, searchPages } = usePdfText(pdfDocument, searchDocument)

  const abortControllerRef = useRef<AbortController | null>(null)

  // Conversation memory: accumulates compressed context from messages outside the sliding window
  const conversationMemoryRef = useRef("")
  const lastCompressedCountRef = useRef(0)
  const sessionIdRef = useRef(currentSessionId)
  // Reset memory on session switch
  useEffect(() => {
    sessionIdRef.current = currentSessionId
    conversationMemoryRef.current = ""
    lastCompressedCountRef.current = 0
  }, [currentSessionId])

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

  const togglePinPage = useCallback((pageNum: number) => {
    setPinnedPages((prev) => {
      if (prev.includes(pageNum)) return prev.filter((p) => p !== pageNum)
      return [...prev, pageNum]
    })
  }, [])

  useEffect(() => {
    if (!currentSessionId) return
    void loadHistory(currentSessionId).then((history) => {
      if (history.length > 0) {
        setMessages(
          history.map((h) => ({
            id: h.id,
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
  }, [currentSessionId])

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isLoading) return
      if (!documentFingerprint) return

      console.log(`[QuesterChat] sendMessage triggered | Query: "${text}"`)
      exitStepper()

      abortControllerRef.current = new AbortController()

      let userDbMsg
      if (currentSessionId) {
        userDbMsg = await saveMessage(documentFingerprint, currentSessionId, "user", text)
      }
      const userMessage: Message = {
        id: userDbMsg?.id,
        role: "user",
        content: text,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, userMessage])
      setInputText("")
      setIsLoading(true)

      try {
        let attempt = 0
        const maxAttempts = 2
        let usePrunedHistory = false
        let searchTimedOut = false

        while (attempt < maxAttempts) {
          try {
            assertGeminiApiKeys()

            // Pre-query search & baseline context gathering
            const {
              uniquePages,
              contextText,
              visualParts,
              filteredOutline,
              pagesToCapture,
              searchTimedOut: timedOutResult,
            } = await gatherChatContext({
              text,
              currentPage,
              pageCount,
              outline,
              pinnedPages,
              activeVisualPages,
              extractPageText,
              searchPages,
              pdfDocument,
              documentFingerprint,
            })
            if (timedOutResult) {
              searchTimedOut = true
            }

            console.log(`[QuesterChat] Context gathered (attempt ${attempt + 1}):`, {
              uniquePages,
              contextTextLength: contextText.length,
              pagesToCapture,
            })

            setReferencedPages(uniquePages)
            setPinnedPages([])
            setActiveVisualPages([])

            // Sliding window: keep last 8 messages (4 exchanges)
            const SLIDING_WINDOW = 8
            let recentMessages: typeof messages
            if (usePrunedHistory) {
              recentMessages = messages.length > 0 ? messages.slice(-1) : []
            } else {
              recentMessages = messages.length > SLIDING_WINDOW
                ? messages.slice(-SLIDING_WINDOW)
                : messages
            }

            // Compress messages outside the sliding window into conversation memory
            if (!usePrunedHistory && messages.length > SLIDING_WINDOW) {
              const compressibleCount = messages.length - SLIDING_WINDOW
              if (compressibleCount > lastCompressedCountRef.current) {
                const newDropped = messages.slice(
                  lastCompressedCountRef.current,
                  compressibleCount
                )
                const compressed = compressMessages(newDropped)
                conversationMemoryRef.current = conversationMemoryRef.current
                  ? conversationMemoryRef.current + "\n---\n" + compressed
                  : compressed
                lastCompressedCountRef.current = compressibleCount
                // Cap at 1000 chars to bound token cost
                if (conversationMemoryRef.current.length > 1000) {
                  conversationMemoryRef.current =
                    conversationMemoryRef.current.slice(-1000)
                }
              }
            }

            const contents = createGeminiContents(recentMessages, text)
            const lastContent = contents[contents.length - 1]
            if (lastContent?.role === "user") {
              lastContent.parts.push(...visualParts)
            }

            const systemInstruction = buildAnswerSystemInstruction({
              currentPage,
              pageCount,
              outline: filteredOutline,
              contextText,
              conversationMemory: conversationMemoryRef.current || undefined,
              searchTimedOut,
            })

            console.log(`[QuesterChat] Sending request to Gemini...`, {
              systemInstruction,
              contents,
            })

            const response = await fetchGeminiContent({
              method: "POST",
              signal: abortControllerRef.current?.signal ?? undefined,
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
              const errorText = typeof response.text === "function" ? await response.text() : ""
              throw new Error(
                `Gemini API error: ${response.statusText}. Details: ${errorText}`
              )
            }

            const data = (await response.json()) as {
              candidates?: { content?: { parts?: { text?: string }[] } }[]
            }
            const textResponse =
              data.candidates?.[0]?.content?.parts?.[0]?.text ?? ""
            console.log(`[QuesterChat] Gemini raw parts text response:`, textResponse)

            let responseJson: {
              text: string
              steps?: Step[]
              requestImage?: { page: number; reason: string }
              requestPages?: { pages: number[]; reason: string }
              requestSearch?: { query: string }
            }
            try {
              responseJson = JSON.parse(sanitizeJsonString(textResponse || "{}")) as typeof responseJson
              console.log(`[QuesterChat] Gemini parsed response JSON successfully:`, responseJson)
            } catch (e) {
              console.error("[QuesterChat] AI returned malformed JSON. Raw response:", textResponse, e)
              responseJson = {
                text: textResponse
                  ? `AI returned a malformed response:\n\n${textResponse}`
                  : "AI returned a malformed response.",
              }
            }

            let retryCount = 0
            const maxRetries = 2
            let currentSystemInstruction = systemInstruction
            const currentVisualParts = [...visualParts]
            let currentContextText!: string
            let currentFilteredOutline!: typeof filteredOutline

            while (retryCount < maxRetries) {
              let needRetry = false
              let statusMessage = ""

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

              let newSearchPages: number[] = []
              if (responseJson.requestSearch && typeof responseJson.requestSearch.query === "string" && responseJson.requestSearch.query.trim()) {
                const searchQuery = responseJson.requestSearch.query.trim()
                const searchResults = await executeSearchRetrieval({
                  query: searchQuery,
                  pdfDocument,
                  outline,
                  pageCount,
                  searchPages,
                  extractPageText,
                  documentFingerprint,
                })
                newSearchPages = searchResults.pages.filter(
                  (p) => !uniquePages.includes(p)
                )
                if (newSearchPages.length > 0) {
                  needRetry = true
                  statusMessage += `*(Quester searched for "${searchQuery}" and retrieved page(s) ${newSearchPages.join(", ")} for context...)*\n`
                  newPages = Array.from(new Set([...newPages, ...newSearchPages]))
                }
              }

               const newImagePages: number[] = []
              if (responseJson.requestImage?.page) {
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

              console.log(`[QuesterChat] Retry evaluation | retryCount: ${retryCount} | needRetry: ${needRetry}`, {
                newPages,
                newImagePages,
                requestPages: responseJson.requestPages,
                requestSearch: responseJson.requestSearch,
                requestImage: responseJson.requestImage,
              })

              if (!needRetry) break

              setMessages((prev) => [
                ...prev,
                {
                  role: "model",
                  content: statusMessage.trim(),
                  timestamp: new Date(),
                },
              ])

              try {
                if (newPages.length > 0) {
                  console.log(`[QuesterChat] Fetching text for pages: [${newPages.join(", ")}]`)
                  uniquePages.push(...newPages)
                  const allContexts = await Promise.all(
                    uniquePages.map(async (pageNum) => {
                      const pageText = await extractPageText(pageNum)
                      if (pageText) {
                        const outlineTitle =
                          outline?.find((o) => o.pageNumber === pageNum)?.title ?? `Page ${pageNum}`
                        return `[Page ${pageNum} (TOC Section: "${outlineTitle}")]\n${pageText}`
                      }
                      return null
                    })
                  ).then((results) => results.filter((res): res is string => res !== null))
                  currentContextText = allContexts.join("\n\n")

                  setReferencedPages([...uniquePages])

                  currentFilteredOutline = filterOutlineTree(outline, uniquePages)
                  currentSystemInstruction = buildAnswerSystemInstruction({
                    currentPage,
                    pageCount,
                    outline: currentFilteredOutline,
                    contextText: currentContextText,
                    conversationMemory: conversationMemoryRef.current || undefined,
                    searchTimedOut,
                  })
                }

                if (newImagePages.length > 0 && pdfDocument) {
                  console.log(`[QuesterChat] Rendering image for page: [${newImagePages.join(", ")}]`)
                  for (const requestedPage of newImagePages) {
                    const requestedDataUrl = await renderPageToPng(
                      pdfDocument,
                      requestedPage,
                      800
                    )
                    const requestedBase64 = requestedDataUrl.split(",")[1]
                    currentVisualParts.push({
                      inlineData: {
                        mimeType: "image/png",
                        data: requestedBase64,
                      },
                    })
                    pagesToCapture.push(requestedPage)
                  }
                }

                const retryContents = createGeminiContents(recentMessages, text)
                const lastRetryContent = retryContents[retryContents.length - 1]
                if (lastRetryContent?.role === "user") {
                  lastRetryContent.parts.push(...currentVisualParts)
                }

                console.log(`[QuesterChat] Sending RETRY request to Gemini...`, {
                  systemInstruction: currentSystemInstruction,
                  contents: retryContents,
                })

                const retryResponse = await fetchGeminiContent({
                  method: "POST",
                  signal: abortControllerRef.current?.signal ?? undefined,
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
                    retryData.candidates?.[0]?.content?.parts?.[0]?.text ?? ""
                  console.log(`[QuesterChat] Retry Gemini raw parts text response:`, retryTextResponse)
                  try {
                    responseJson = JSON.parse(sanitizeJsonString(retryTextResponse || "{}")) as typeof responseJson
                    console.log(`[QuesterChat] Retry Gemini parsed response JSON successfully:`, responseJson)
                  } catch (e) {
                    console.error("[QuesterChat] Retry: AI returned malformed JSON. Raw:", retryTextResponse, e)
                    responseJson = {
                      text: retryTextResponse
                        ? `AI returned a malformed response:\n\n${retryTextResponse}`
                        : "AI returned a malformed response.",
                    }
                  }
                } else {
                  const retryErrorText = typeof retryResponse.text === "function" ? await retryResponse.text() : ""
                  console.error(`[QuesterChat] Retry request failed with status: ${retryResponse.status} ${retryResponse.statusText}. Details: ${retryErrorText}`)
                  break
                }
              } catch (err) {
                console.error("Auto-retry failed:", err)
                break
              }

              retryCount++
            }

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

            if (responseJson.steps && responseJson.steps.length > 0) {
              if (speechEnabled) {
                onSpeakResponse(responseJson.text, responseJson.steps)
              } else {
                startStepper(responseJson.steps)
              }
            } else if (speechEnabled) {
              onSpeakResponse(responseJson.text)
            }
            break // break attempt loop on success
          } catch (error: unknown) {
            const errorMsg = error instanceof Error ? error.message : String(error)
            const isRateLimit =
              errorMsg.includes("429") ||
              errorMsg.toLowerCase().includes("quota") ||
              errorMsg.toLowerCase().includes("rate limit")

            if (attempt === 0 && isRateLimit) {
              console.warn("[QuesterChat] Rate limit hit (429/quota). Pruning history, clearing memory, and retrying attempt 2...", error)
              usePrunedHistory = true
              conversationMemoryRef.current = ""
              setMessages((prev) => prev.slice(-2))
              attempt++
              continue
            }
            throw error
          }
        }
      } catch (error: unknown) {
        if (error instanceof Error && error.name === "AbortError") {
          console.log("[QuesterChat] Generation aborted by user")
          return
        }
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
        abortControllerRef.current = null
      }
    },
    [
      messages,
      currentPage,
      pageCount,
      outline,
      documentFingerprint,
      speechEnabled,
      extractPageText,
      searchPages,
      pinnedPages,
      exitStepper,
      startStepper,
      onSpeakResponse,
      currentSessionId,
      pdfDocument,
      activeVisualPages,
      isLoading,
    ]
  )

  const clearMessages = useCallback(async () => {
    if (!currentSessionId) return
    await clearSessionHistory(currentSessionId)
    conversationMemoryRef.current = ""
    lastCompressedCountRef.current = 0
    setMessages([
      {
        role: "model",
        content: "Chat history cleared. How can I help you today?",
        timestamp: new Date(),
      },
    ])
  }, [currentSessionId])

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

  const abortGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    setIsLoading(false)
  }, [])

  const revertToMessage = useCallback(
    async (index: number) => {
      if (index < 0 || index >= messages.length) return
      const targetMessage = messages[index]
      if (targetMessage.role !== "user") return

      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
        abortControllerRef.current = null
      }

      const remainingMessages = messages.slice(0, index)
      setInputText(targetMessage.content)

      if (remainingMessages.length > 0) {
        setMessages(remainingMessages)
      } else {
        setMessages([
          {
            role: "model",
            content: "Hello! I am Quester, your AI Assistant. Speak or type your question about the document, or ask me to turn pages.",
            timestamp: new Date(),
          },
        ])
      }

      setIsLoading(false)

      if (currentSessionId) {
        try {
          const records = await db.chatHistory
            .where("sessionId")
            .equals(currentSessionId)
            .toArray()

          const idsToDelete: number[] = []
          for (const r of records) {
            if (r.id === undefined) continue
            if (targetMessage.id !== undefined) {
              if (r.id >= targetMessage.id) idsToDelete.push(r.id)
            } else if (r.timestamp >= targetMessage.timestamp.getTime()) {
              idsToDelete.push(r.id)
            }
          }

          if (idsToDelete.length > 0) {
            await db.chatHistory.bulkDelete(idsToDelete)
          }
        } catch (error: unknown) {
          console.error("Failed to delete reverted messages from history:", error)
        }
      }
    },
    [messages, currentSessionId, setInputText]
  )

  return {
    messages,
    inputText,
    setInputText,
    isLoading,
    sendMessage,
    clearMessages,
    quickAction,
    abortGeneration,
    revertToMessage,
    activeVisualPages,
    toggleVisualPage,
    referencedPages,
    removeReferencedPage,
    pinnedPages,
    togglePinPage,
    sessions,
    currentSessionId,
    createNewSession,
    switchSession,
    deleteSession: deleteSessionHandler,
    renameSession: renameSessionHandler,
    searchPages,
    extractPageText,
  }
}
