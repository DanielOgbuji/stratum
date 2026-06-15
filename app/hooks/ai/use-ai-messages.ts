import { useState, useEffect, useCallback, useRef } from "react"
import type {
  PDFDocumentProxy,
  ResolvedOutlineItem,
} from "~/hooks/use-stratum-viewer"
import type { Step } from "~/lib/db"
import { usePdfText } from "~/hooks/viewer/use-pdf-text"
import {
  loadHistory,
  saveMessage,
  clearSessionHistory,
} from "~/lib/ai-history-db"
import { usePdfEmbeddings } from "~/hooks/ai/use-pdf-embeddings"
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
} from "~/lib/ai/quester-prompts"
import { gatherChatContext } from "~/lib/ai/chat-context"

interface Message {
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
}

export function useAiMessages({
  pdfDocument,
  currentPage,
  pageCount,
  outline,
  onPageSelect,
  documentFingerprint,
  speechEnabled,
  onSpeakResponse,
  exitStepper,
  startStepper,
}: UseAiMessagesProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [inputText, setInputText] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [activeVisualPages, setActiveVisualPages] = useState<number[]>([])
  const [referencedPages, setReferencedPages] = useState<number[]>([])
  const [pinnedPages, setPinnedPages] = useState<number[]>([])

  const {
    indexedCount: embeddingIndexedCount,
    totalCount: embeddingTotalCount,
    searchVectors,
    ensureEmbeddings,
  } = usePdfEmbeddings(pdfDocument, documentFingerprint)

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

  const { extractPageText, searchPages } = usePdfText(pdfDocument)

  // Conversation memory: accumulates compressed context from messages outside the sliding window
  const conversationMemoryRef = useRef("")
  const lastCompressedCountRef = useRef(0)
  const sessionIdRef = useRef(currentSessionId)
  // Reset memory on session switch
  if (sessionIdRef.current !== currentSessionId) {
    sessionIdRef.current = currentSessionId
    conversationMemoryRef.current = ""
    lastCompressedCountRef.current = 0
  }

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

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isLoading) return
      if (!documentFingerprint) return

      exitStepper()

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
          searchVectors,
          ensureEmbeddings,
          extractPageText,
          searchPages,
          pdfDocument,
        })

        setReferencedPages(uniquePages)
        setPinnedPages([])
        setActiveVisualPages([])

        // Sliding window: keep last 20 messages (10 exchanges)
        const SLIDING_WINDOW = 20
        const recentMessages =
          messages.length > SLIDING_WINDOW
            ? messages.slice(-SLIDING_WINDOW)
            : messages

        // Compress messages outside the sliding window into conversation memory
        if (messages.length > SLIDING_WINDOW) {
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
        if (lastContent && lastContent.role === "user") {
          lastContent.parts.push(...visualParts)
        }

        const systemInstruction = buildAnswerSystemInstruction({
          currentPage,
          pageCount,
          outline: filteredOutline,
          contextText,
          conversationMemory: conversationMemoryRef.current || undefined,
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
          data.candidates?.[0]?.content?.parts?.[0]?.text || ""
        let responseJson: {
          text: string
          steps?: Step[]
          requestImage?: { page: number; reason: string }
          requestPages?: { pages: number[]; reason: string }
        }
        try {
          responseJson = JSON.parse(sanitizeJsonString(textResponse || "{}"))
        } catch {
          console.error("AI returned malformed JSON. Raw response:", textResponse)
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
        let currentContextText = contextText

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
              // Rebuild context from all collected pages (text cache makes re-fetch cheap)
              const allContexts = await Promise.all(
                uniquePages.map(async (pageNum) => {
                  const pageText = await extractPageText(pageNum)
                  if (pageText) {
                    const outlineTitle =
                      outline?.find((o) => o.pageNumber === pageNum)?.title || `Page ${pageNum}`
                    return `[Page ${pageNum} (TOC Section: "${outlineTitle}")]\n${pageText}`
                  }
                  return null
                })
              ).then((results) => results.filter((res): res is string => res !== null))
              currentContextText = allContexts.join("\n\n")

              setReferencedPages([...uniquePages])

              currentSystemInstruction = buildAnswerSystemInstruction({
                currentPage,
                pageCount,
                outline: filteredOutline,
                contextText: currentContextText,
                conversationMemory: conversationMemoryRef.current || undefined,
              })
            }

            if (newImagePages.length > 0) {
              for (const requestedPage of newImagePages) {
                const requestedDataUrl = await renderPageToPng(
                  pdfDocument!,
                  requestedPage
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
                retryData.candidates?.[0]?.content?.parts?.[0]?.text || ""
              try {
                responseJson = JSON.parse(sanitizeJsonString(retryTextResponse || "{}"))
              } catch {
                console.error("Retry: AI returned malformed JSON. Raw:", retryTextResponse)
                responseJson = {
                  text: retryTextResponse
                    ? `AI returned a malformed response:\n\n${retryTextResponse}`
                    : "AI returned a malformed response.",
                }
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
      onSpeakResponse,
      currentSessionId,
      activeVisualPages,
      searchVectors,
      ensureEmbeddings,
      pdfDocument,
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
  }, [currentSessionId, clearSessionHistory])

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

  return {
    messages,
    inputText,
    setInputText,
    isLoading,
    sendMessage,
    clearMessages,
    quickAction,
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
    embeddingIndexedCount,
    embeddingTotalCount,
  }
}
