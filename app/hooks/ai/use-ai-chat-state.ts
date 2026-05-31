import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import type { PDFDocumentProxy, ResolvedOutlineItem } from "~/hooks/use-stratum-viewer"
import { useSpeech } from "~/hooks/use-speech"
import { usePdfText } from "~/hooks/use-pdf-text"
import { useAiHistoryDb } from "~/hooks/ai/use-ai-history-db"

export interface Step {
  page: number
  highlight: string
  explanation: string
}

interface Message {
  role: "user" | "model"
  content: string
  timestamp: Date
  steps?: Step[]
}

interface FlatOutlineItem {
  title: string
  page: number
}

function flattenOutline(items: ResolvedOutlineItem[] | null): FlatOutlineItem[] {
  if (!items) return []
  const result: FlatOutlineItem[] = []
  function traverse(arr: ResolvedOutlineItem[]) {
    for (const item of arr) {
      if (item.pageNumber !== null && item.pageNumber !== undefined) {
        result.push({ title: item.title, page: item.pageNumber })
      }
      if (item.items && item.items.length > 0) {
        traverse(item.items)
      }
    }
  }
  traverse(items)
  return result
}

let currentKeyIndex = 0

async function fetchWithKeyFallback(
  options: Omit<RequestInit, "headers" | "body"> & { body: object; headers?: Record<string, string> }
): Promise<Response> {
  const keys = [
    import.meta.env.VITE_GEMINI_API_KEY_1,
    import.meta.env.VITE_GEMINI_API_KEY_2,
    import.meta.env.VITE_GEMINI_API_KEY_3,
    import.meta.env.VITE_GEMINI_API_KEY_4,
    import.meta.env.VITE_GEMINI_API_KEY_5,
    import.meta.env.VITE_GEMINI_API_KEY,
  ].filter(Boolean) as string[]

  if (keys.length === 0) {
    throw new Error("No Gemini API keys found. Please set VITE_GEMINI_API_KEY_1..5 or VITE_GEMINI_API_KEY.")
  }

  const models = [
    "models/gemini-3.1-flash-lite:generateContent",
    "models/gemini-2.5-flash:generateContent",
    "models/gemini-2.0-flash:generateContent",
    "models/gemini-2.5-flash-lite:generateContent",
    "models/gemini-2.0-flash-lite:generateContent",
  ]

  for (const modelPath of models) {
    let keyAttempts = 0
    const maxKeyAttempts = keys.length

    while (keyAttempts < maxKeyAttempts) {
      const apiKey = keys[currentKeyIndex]
      const url = `https://generativelanguage.googleapis.com/v1beta/${modelPath}?key=${apiKey}`

      try {
        const response = await fetch(url, {
          ...options,
          headers: {
            "Content-Type": "application/json",
            ...options.headers,
          },
          body: JSON.stringify(options.body),
        })

        if (response.ok) {
          return response
        }

        const errorText = await response.clone().text()
        const isModelNotFoundError =
          response.status === 404 ||
          (response.status === 400 && (errorText.includes("not found") || errorText.includes("not supported")))

        if (isModelNotFoundError) {
          console.warn(`Model ${modelPath} is not supported or not found. Falling back to next model.`)
          break
        }

        const isQuotaOrKeyError =
          response.status === 429 ||
          response.status === 403 ||
          errorText.includes("QUOTA_EXHAUSTED") ||
          errorText.includes("API_KEY_INVALID") ||
          errorText.includes("rate limit")

        if (isQuotaOrKeyError) {
          console.warn(
            `Gemini API key index ${currentKeyIndex} failed (Status ${response.status}) on model ${modelPath}. Rotating to next key.`
          )
          currentKeyIndex = (currentKeyIndex + 1) % keys.length
          keyAttempts++
          continue
        }

        return response
      } catch (err) {
        console.error(`Network or fetch error with API key index ${currentKeyIndex} on model ${modelPath}:`, err)
        currentKeyIndex = (currentKeyIndex + 1) % keys.length
        keyAttempts++
      }
    }
  }

  throw new Error("All Gemini API keys and models exhausted or failed.")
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
  const sendMessageRef = useRef<((text: string) => Promise<void>) | undefined>(undefined)

  const { loadHistory, saveMessage, clearHistory } = useAiHistoryDb()
  const { getContextText, extractPageText, searchPages } = usePdfText(pdfDocument)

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
    speechError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  } = useSpeech({
    onResult: handleVoiceResult,
    onSpeakEnd: handleSpeakEnd,
  })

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

  // Load chat log history when document changes
  useEffect(() => {
    if (!documentFingerprint) {
      setMessages([
        {
          role: "model",
          content: "Hello! I am Quester, your AI Assistant. Speak or type your question about the document, or ask me to turn pages.",
          timestamp: new Date(),
        },
      ])
      return
    }

    loadHistory(documentFingerprint).then((history) => {
      if (history.length > 0) {
        setMessages(
          history.map((h) => ({
            role: h.role,
            content: h.content,
            timestamp: new Date(h.timestamp),
          }))
        )
      } else {
        setMessages([
          {
            role: "model",
            content: "Hello! I am Quester, your AI Assistant. Speak or type your question about the document, or ask me to turn pages.",
            timestamp: new Date(),
          },
        ])
      }
    })
  }, [documentFingerprint, loadHistory])

  // Handles sending message to proxy route
  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isLoading) return
      if (!documentFingerprint) return

      // Stop active stepper session when new query begins
      exitStepper()

      // Save user message to IndexedDB and state
      await saveMessage(documentFingerprint, "user", text)
      const userMessage: Message = {
        role: "user",
        content: text,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, userMessage])
      setInputText("")
      setIsLoading(true)

      try {
        const keys = [
          import.meta.env.VITE_GEMINI_API_KEY_1,
          import.meta.env.VITE_GEMINI_API_KEY_2,
          import.meta.env.VITE_GEMINI_API_KEY_3,
          import.meta.env.VITE_GEMINI_API_KEY_4,
          import.meta.env.VITE_GEMINI_API_KEY_5,
          import.meta.env.VITE_GEMINI_API_KEY,
        ].filter(Boolean)

        if (keys.length === 0) {
          throw new Error("No Gemini API keys found. Please set VITE_GEMINI_API_KEY_1..5 or VITE_GEMINI_API_KEY in your .env file.")
        }

        // 1. Parse @page matches from the input text (e.g. "@380")
        const pageMatches = text.match(/@\d+/g)
        const typedPinnedPages: number[] = []
        if (pageMatches) {
          pageMatches.forEach((m) => {
            const pageNum = parseInt(m.substring(1), 10)
            if (pageNum >= 1 && pageNum <= pageCount) {
              typedPinnedPages.push(pageNum)
            }
          })
        }

        const mergedPinnedPages = Array.from(new Set([...pinnedPages, ...typedPinnedPages]))

        // 2. Retrieval Planner Step
        let pagesToFetch: number[] = []
        try {
          const plannerPrompt = 
            `User Query: "${text}"\n` +
            `Current Page: ${currentPage}\n` +
            `Table of Contents:\n${JSON.stringify(flattenOutline(outline))}\n\n` +
            `Analyze the User Query to identify all sub-questions or topics. For each topic, find the most relevant section page numbers in the Table of Contents. You must fetch pages covering all parts of the query (e.g. definitions and sub-topics like conduction/convection/radiation). Output a JSON object with schema: { "pagesToFetch": number[] }. Choose at most 10 pages.`

          const plannerResponse = await fetchWithKeyFallback(
            {
              method: "POST",
              body: {
                contents: [{ role: "user", parts: [{ text: plannerPrompt }] }],
                systemInstruction: {
                  parts: [{ text: "You are a retrieval planner. Output valid JSON matching the schema only." }],
                },
                generationConfig: {
                  responseMimeType: "application/json",
                  temperature: 0.1,
                },
              },
            }
          )

          if (plannerResponse.ok) {
            const plannerData = await plannerResponse.json()
            const plannerText = plannerData.candidates?.[0]?.content?.parts?.[0]?.text || "{}"
            const parsedPlanner = JSON.parse(plannerText) as { pagesToFetch?: number[] }
            if (Array.isArray(parsedPlanner.pagesToFetch)) {
              pagesToFetch = parsedPlanner.pagesToFetch
            }
          }
        } catch (err) {
          console.error("Gemini planner failed, falling back to keyword search:", err)
          pagesToFetch = await searchPages(text)
        }

        // Merge automatic retrieval results with explicitly pinned page lists
        mergedPinnedPages.forEach((p) => {
          if (!pagesToFetch.includes(p)) {
            pagesToFetch.push(p)
          }
        })

        // 3. Gather context texts for retrieved pages
        const uniquePages = Array.from(new Set(pagesToFetch)).filter(p => p >= 1 && p <= pageCount).slice(0, 10)
        const extraContexts = await Promise.all(
          uniquePages.map(async (pageNum) => {
            const pageText = await extractPageText(pageNum)
            if (pageText) {
              const outlineTitle = outline?.find((o) => o.pageNumber === pageNum)?.title || `Page ${pageNum}`
              return `[Page ${pageNum} (TOC Section: "${outlineTitle}")]\n${pageText}`
            }
            return null
          })
        ).then(results => results.filter((res): res is string => res !== null))

        let contextText = ""
        if (extraContexts.length > 0) {
          contextText += extraContexts.join("\n\n")
        }

        // Reset manual pinned pages list after sending query
        setPinnedPages([])

        // 4. Main LLM Generation Call
        const contents = messages.map((m) => ({
          role: m.role === "model" ? "model" : "user",
          parts: [{ text: m.content }],
        }))
        contents.push({ role: "user", parts: [{ text: text }] })

        const systemInstruction = 
          "You are Quester, the AI assistant integrated into a high-fidelity 3D Flipbook viewer.\n" +
          "You assist users in understanding the loaded document and navigating through it.\n" +
          `Current document state:\n` +
          `- Current Page: ${currentPage}\n` +
          `- Total Pages: ${pageCount}\n` +
          `- Outline/Table of Contents: ${JSON.stringify(flattenOutline(outline))}\n` +
          `- Provided Text Content for Reference:\n"""\n${contextText}\n"""\n\n` +
          "Rules:\n" +
          "1. You must respond in a valid JSON object matching this schema:\n" +
          "   {\n" +
          "     \"text\": \"Overall summary response to display in chat logs and read first.\",\n" +
          "     \"steps\": [\n" +
          "       {\n" +
          "         \"page\": number,\n" +
          "         \"highlight\": \"exact unique text snippet on that page to highlight (case-insensitive)\",\n" +
          "         \"explanation\": \"the explanation to speak and display for this specific step\"\n" +
          "       }\n" +
          "     ]\n" +
          "   }\n" +
          "2. AUTONOMOUS STEP MATCHING: If the answer spans multiple points or pages (e.g. comparing concepts across different chapters), break it down into sequential steps. Each step must turn to the correct page, specify the exact unique text segment on that page, and provide the explanation. DO NOT ask the user for permission to turn pages (avoid saying 'Should I turn to page 54?'). Just define the steps.\n" +
          "3. EXACT HIGHLIGHT VERBATIMS: The 'highlight' snippet MUST be a verbatim, word-for-word copy of text that actually exists on that page in the provided 'Provided Text Content for Reference'. Do not paraphrase, summarize, or edit punctuation. If the highlight does not match the page text verbatim, the highlight will fail to render. You must always select a valid highlight; setting highlight to null is not allowed.\n" +
          "4. CONTEXTUAL & LOGICAL HIGHLIGHTS: Choose highlights that are highly relevant to the specific point being made in each step. The sequence of highlights across steps must form a cohesive, logical flow that builds and consolidates your overall answer. Select a verbatim phrase or sentence (typically 5 to 15 words) containing the key explanation context. Avoid generic single words that match irrelevant paragraphs. You must always highlight something for every step.\n" +
          "5. MULTI-PAGE RETRIEVAL & ANSWERING: You have access to the text content of the requested pages (under 'Provided Text Content for Reference'). If the user's question cannot be answered by the provided context, state that you cannot answer without the user pinning or referencing the correct pages. You MUST answer using the information from these pages and generate steps that navigate the user to those pages. Never state that you cannot answer without the user turning the page. Your primary role is to find the answer in the provided context and guide the user there automatically.\n" +
          "6. If no multi-part steps are needed, provide a single step for the current page."

        const response = await fetchWithKeyFallback(
          {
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
          }
        )

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(`Gemini API error: ${response.statusText}. Details: ${errorText}`)
        }

        const data = (await response.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[]
        }
        const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}"
        const responseJson = JSON.parse(textResponse) as {
          text: string
          steps?: Step[]
        }

        // 5. Save model reply to DB and state
        await saveMessage(documentFingerprint, "model", responseJson.text)
        const aiMessage: Message = {
          role: "model",
          content: responseJson.text || "I was unable to answer that.",
          timestamp: new Date(),
          steps: responseJson.steps,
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
            content: "Sorry, I encountered an error communicating with the server.",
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
      getContextText,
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
    if (!isAutoplayActive || isSpeakingActive || isPageTurning || steps.length === 0) {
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
  }, [isAutoplayActive, isSpeakingActive, isPageTurning, steps, currentStepIndex])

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
    if (!documentFingerprint) return
    await clearHistory(documentFingerprint)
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
  }, [documentFingerprint, clearHistory, stopSpeaking, stopListening, exitStepper])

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
      ? { text: steps[currentStepIndex].highlight, page: steps[currentStepIndex].page }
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
    speechError,
    toggleListening,
    sendMessage,
    clearChat,
    quickAction,
    activeHighlight,
    stopSpeaking,
    stopListening,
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
  }
}
