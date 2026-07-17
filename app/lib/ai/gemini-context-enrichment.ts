import type { PDFDocumentProxy, ResolvedOutlineItem } from "~/hooks/use-stratum-viewer"
import type { Message, ResponseJson } from "~/hooks/ai/use-ai-messages"
import type { Step } from "~/lib/db"
import { getActiveAiInfo, assertGeminiApiKeys, fetchGeminiContent } from "~/lib/ai/gemini-client"
import {
  buildAnswerSystemInstruction,
  createGeminiContents,
  filterOutlineTree,
  type ChatPart,
} from "~/lib/ai/quester-prompts"
import { gatherChatContext, executeSearchRetrieval } from "~/lib/ai/chat-context"
import { renderPageToPng } from "~/lib/pdf-render"
import { parseGeminiResponse, buildGeminiRequestBody, collectNewRetryPages } from "~/lib/ai/gemini-pipeline-utils"
import { saveMessage } from "~/lib/ai-history-db"

export function correctStepPages(steps: Step[] | undefined, contextText: string): void {
  if (!steps || !contextText) return

  const pageSections = contextText.split(/(?=\[Page \d+)/)

  for (const step of steps) {
    if (!step.highlight) continue
    const normalizedHighlight = step.highlight.replace(/\s+/g, " ").trim()

    for (const section of pageSections) {
      const headerExec = /\[Page (\d+)/.exec(section)
      if (!headerExec) continue
      const pageNum = Number.parseInt(headerExec[1], 10)
      const normalizedSection = section.replace(/\s+/g, " ").trim()
      if (normalizedSection.includes(normalizedHighlight)) {
        step.page = pageNum
        break
      }
    }
  }
}

export interface EnrichContextOpts {
  extractPageText: (page: number) => Promise<string | null>
  outline: ResolvedOutlineItem[] | null
  currentPage: number
  pageCount: number
  pdfDocument: PDFDocumentProxy | null
  conversationMemory: React.RefObject<string>
  setReferencedPages: (pages: number[]) => void
  replyLevel?: "default" | "high" | "max"
}

export interface EnrichContextInputOpts {
  uniquePages: number[]
  currentVisualParts: unknown[]
  newImagePages: number[]
  pagesToCapture: number[]
  currentFilteredOutline: ReturnType<typeof filterOutlineTree>
  searchTimedOut: boolean
}

export interface RetryAttemptOpts extends EnrichContextOpts {
  abortControllerRef: { current: AbortController | null }
}

export interface RetryAttemptInputOpts {
  uniquePages: number[]
  currentVisualParts: ChatPart[]
  newImagePages: number[]
  pagesToCapture: number[]
  currentFilteredOutline: ReturnType<typeof filterOutlineTree>
  currentSystemInstruction: string
  recentMessages: { role: "user" | "model"; content: string }[]
  text: string
  searchTimedOut: boolean
  allNewPages: number[]
}

export interface RetryLoopOpts {
  fetchSearchPages: (
    responseJson: ResponseJson,
    uniquePages: number[]
  ) => Promise<{ pages: number[]; statusMessage: string }>
  executeRetryAttempt: (
    responseJson: ResponseJson,
    opts: RetryAttemptInputOpts
  ) => Promise<{ responseJson: ResponseJson; enriched: { contextText: string; filteredOutline: ReturnType<typeof filterOutlineTree>; systemInstruction: string } | null }>
  setMessages: React.Dispatch<React.SetStateAction<{ role: "user" | "model"; content: string; timestamp: Date }[]>>
  pageCount: number
}

export interface HandleSuccessOpts {
  documentFingerprint: string | null
  speechEnabled: boolean
  onSpeakResponse: (text: string, steps?: Step[]) => void
  startStepper: (steps: Step[]) => void
  setMessages: React.Dispatch<React.SetStateAction<{ role: "user" | "model"; content: string; timestamp: Date }[]>>
}

export async function fetchSearchPages(
  responseJson: ResponseJson,
  uniquePages: number[],
  searchRetrievalFn: (query: string, signal?: AbortSignal, allowedPages?: number[]) => Promise<{ page: number; score: number }[]>,
  deps: {
    pdfDocument: PDFDocumentProxy | null
    outline: ResolvedOutlineItem[] | null
    pageCount: number
    extractPageText: (page: number) => Promise<string | null>
    documentFingerprint: string | null
  }
): Promise<{ pages: number[]; statusMessage: string }> {
  if (!responseJson.requestSearch || typeof responseJson.requestSearch.query !== "string" || !responseJson.requestSearch.query.trim()) {
    return { pages: [], statusMessage: "" }
  }
  const searchQuery = responseJson.requestSearch.query.trim()
  const searchResults = await executeSearchRetrieval({
    query: searchQuery,
    pdfDocument: deps.pdfDocument,
    outline: deps.outline,
    pageCount: deps.pageCount,
    searchPages: searchRetrievalFn,
    extractPageText: deps.extractPageText,
    documentFingerprint: deps.documentFingerprint,
  })
  const newSearchPages = searchResults.pages.filter((p) => !uniquePages.includes(p))
  if (newSearchPages.length === 0) return { pages: [], statusMessage: "" }
  return {
    pages: newSearchPages,
    statusMessage: `*(Quester searched for "${searchQuery}" and retrieved page(s) ${newSearchPages.join(", ")} for context...)*\n`,
  }
}

export async function enrichContextFromNewPages(
  newPages: number[],
  opts: EnrichContextInputOpts,
  deps: EnrichContextOpts
): Promise<{ contextText: string; filteredOutline: ReturnType<typeof filterOutlineTree>; systemInstruction: string }> {
  const { uniquePages, currentVisualParts, newImagePages, pagesToCapture, currentFilteredOutline, searchTimedOut } = opts
  const { extractPageText, outline, currentPage, pageCount, pdfDocument, conversationMemory, setReferencedPages, replyLevel } = deps
  let contextText = ""
  let filteredOutline = currentFilteredOutline
  let systemInstruction = ""

  if (newPages.length > 0) {
    console.debug(`[QuesterChat] Fetching text for pages: [${newPages.join(", ")}]`)
    uniquePages.push(...newPages)
    const allContexts = await Promise.all(
      uniquePages.map(async (pageNum) => {
        const pageText = await extractPageText(pageNum)
        if (pageText) {
          const outlineTitle = outline?.find((o) => o.pageNumber === pageNum)?.title ?? `Page ${pageNum}`
          return `[Page ${pageNum} (TOC Section: "${outlineTitle}")]\n${pageText}`
        }
        return null
      })
    ).then((results) => results.filter((res): res is string => res !== null))
    contextText = allContexts.join("\n\n")
    setReferencedPages([...uniquePages])
    filteredOutline = filterOutlineTree(outline, uniquePages)
    systemInstruction = buildAnswerSystemInstruction({
      currentPage,
      pageCount,
      outline: filteredOutline,
      contextText,
      conversationMemory: conversationMemory.current || undefined,
      searchTimedOut,
      replyLevel,
    })
  }

  if (newImagePages.length > 0 && pdfDocument) {
    console.debug(`[QuesterChat] Rendering image for page: [${newImagePages.join(", ")}]`)
    for (const requestedPage of newImagePages) {
      const requestedDataUrl = await renderPageToPng(pdfDocument, requestedPage, 800)
      const requestedBase64 = requestedDataUrl.split(",")[1]
      currentVisualParts.push({ inlineData: { mimeType: "image/png", data: requestedBase64 } })
      pagesToCapture.push(requestedPage)
    }
  }

  return { contextText, filteredOutline, systemInstruction }
}

export async function executeRetryAttempt(
  responseJson: ResponseJson,
  inputOpts: RetryAttemptInputOpts,
  deps: RetryAttemptOpts
): Promise<{ responseJson: ResponseJson; enriched: { contextText: string; filteredOutline: ReturnType<typeof filterOutlineTree>; systemInstruction: string } | null }> {
  const { uniquePages, currentVisualParts, newImagePages, pagesToCapture, currentFilteredOutline, currentSystemInstruction, recentMessages, text, searchTimedOut, allNewPages } = inputOpts
  const enriched = await enrichContextFromNewPages(
    allNewPages, { uniquePages, currentVisualParts, newImagePages, pagesToCapture, currentFilteredOutline, searchTimedOut },
    { extractPageText: deps.extractPageText, outline: deps.outline, currentPage: deps.currentPage, pageCount: deps.pageCount, pdfDocument: deps.pdfDocument, conversationMemory: deps.conversationMemory, setReferencedPages: deps.setReferencedPages, replyLevel: deps.replyLevel }
  )

  const retryContents = createGeminiContents(recentMessages, text)
  const lastRetryContent = retryContents[retryContents.length - 1]
  if (lastRetryContent?.role === "user") {
    lastRetryContent.parts.push(...currentVisualParts)
  }

  const instruction = enriched.systemInstruction || currentSystemInstruction
  console.debug(`[QuesterChat] Sending RETRY request to Gemini...`, { systemInstruction: instruction, contents: retryContents })

  const retryResponse = await fetchGeminiContent(
    buildGeminiRequestBody(recentMessages, currentVisualParts, text, { systemInstruction: instruction, contents: retryContents, instruction, abortSignal: deps.abortControllerRef.current?.signal })
  )

  if (!retryResponse.ok) {
    const retryErrorText = typeof retryResponse.text === "function" ? await retryResponse.text() : ""
    console.error(`[QuesterChat] Retry request failed with status: ${retryResponse.status} ${retryResponse.statusText}. Details: ${retryErrorText}`)
    return { responseJson, enriched: null }
  }

  return { responseJson: await parseGeminiResponse(retryResponse), enriched }
}

export async function handleRetryLoop(
  responseJson: ResponseJson,
  inputOpts: {
    uniquePages: number[]
    visualParts: ChatPart[]
    pagesToCapture: number[]
    systemInstruction: string
    recentMessages: { role: "user" | "model"; content: string }[]
    text: string
    searchTimedOut: boolean
  },
  deps: RetryLoopOpts
): Promise<ResponseJson> {
  const { uniquePages, visualParts, pagesToCapture, systemInstruction, recentMessages, text, searchTimedOut } = inputOpts
  const { fetchSearchPages: fetchSearchPagesFn, executeRetryAttempt: executeRetryAttemptFn, setMessages, pageCount } = deps
  let retryCount = 0
  const maxRetries = 2
  let currentSystemInstruction = systemInstruction
  const currentVisualParts = [...visualParts]
  let currentFilteredOutline!: ReturnType<typeof filterOutlineTree>

  while (retryCount < maxRetries) {
    const { newPages, newImagePages, statusMessage, needRetry: pagesNeedRetry } =
      collectNewRetryPages(responseJson, uniquePages, pagesToCapture, pageCount)

    const searchResult = await fetchSearchPagesFn(responseJson, uniquePages)
    const allNewPages = Array.from(new Set([...newPages, ...searchResult.pages]))
    const needRetry = pagesNeedRetry || searchResult.pages.length > 0
    const combinedStatus = statusMessage + searchResult.statusMessage

    console.debug(`[QuesterChat] Retry evaluation | retryCount: ${retryCount} | needRetry: ${needRetry}`, {
      newPages: allNewPages, newImagePages,
      requestPages: responseJson.requestPages, requestSearch: responseJson.requestSearch, requestImage: responseJson.requestImage,
    })

    if (!needRetry) break

    setMessages((prev) => [
      ...prev,
      { role: "model", content: combinedStatus.trim(), timestamp: new Date() },
    ])

    try {
      const result = await executeRetryAttemptFn(
        responseJson, { uniquePages, currentVisualParts, newImagePages, pagesToCapture, currentFilteredOutline, currentSystemInstruction, recentMessages, text, searchTimedOut, allNewPages }
      )
      responseJson = result.responseJson
      if (result.enriched) {
        if (result.enriched.systemInstruction) currentSystemInstruction = result.enriched.systemInstruction
        if (result.enriched.filteredOutline) currentFilteredOutline = result.enriched.filteredOutline
      }
    } catch (error) {
      console.error("Auto-retry failed:", error)
      break
    }

    retryCount++
  }
  return responseJson
}

// eslint-disable-next-line max-params -- this function's params map directly to its logical inputs
export async function handleSuccess(
  responseJson: ResponseJson,
  uniquePages: number[],
  pagesToCapture: number[],
  currentSessionId: string | null,
  opts: HandleSuccessOpts
): Promise<void> {
  const { documentFingerprint, speechEnabled, onSpeakResponse, startStepper, setMessages } = opts
  const activeAiInfo = getActiveAiInfo()
  const sources = uniquePages.map((pageNum) => ({
    page: pageNum,
    hasImage: pagesToCapture.includes(pageNum),
  }))

  if (currentSessionId && documentFingerprint) {
    await saveMessage({
      documentId: documentFingerprint,
      sessionId: currentSessionId,
      role: "model",
      content: responseJson.text,
      model: activeAiInfo.model,
      keyName: activeAiInfo.keyName,
      sources,
      steps: responseJson.steps,
      visualizations: responseJson.visualizations,
    })
  }

  setMessages((prev) => [
    ...prev,
    {
      role: "model",
      content: responseJson.text || "I was unable to answer that.",
      timestamp: new Date(),
      steps: responseJson.steps,
      model: activeAiInfo.model,
      keyName: activeAiInfo.keyName,
      sources,
      visualizations: responseJson.visualizations,
    },
  ])

  console.debug("[QuesterChat] handleSuccess: Received response JSON", {
    hasText: !!responseJson.text,
    stepsCount: responseJson.steps?.length ?? 0,
    speechEnabled,
  })

  if (responseJson.steps && responseJson.steps.length > 0) {
    if (speechEnabled) {
      console.debug("[QuesterChat] handleSuccess: Speech is enabled. Delegating to speak response before starting stepper.")
      onSpeakResponse(responseJson.text, responseJson.steps)
    } else {
      console.debug("[QuesterChat] handleSuccess: Speech is disabled. Starting stepper immediately.")
      startStepper(responseJson.steps)
    }
  } else if (speechEnabled) {
    console.debug("[QuesterChat] handleSuccess: No steps found. Speaking response text only.")
    onSpeakResponse(responseJson.text)
  }
}

export interface ExecuteSingleAttemptOpts {
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  pinnedPages: number[]
  activeVisualPages: number[]
  extractPageText: (page: number) => Promise<string | null>
  searchPages: (query: string, signal?: AbortSignal, allowedPages?: number[]) => Promise<{ page: number; score: number }[]>
  pdfDocument: PDFDocumentProxy | null
  documentFingerprint: string | null
  messages: Message[]
  trimSlidingWindow: (msgs: Message[], usePruned: boolean) => Message[]
  compressOldMessages: (history: Message[]) => void
  SLIDING_WINDOW: number
  conversationMemory: React.RefObject<string>
  setReferencedPages: (pages: number[]) => void
  setPinnedPages: (pages: number[]) => void
  setActiveVisualPages: (pages: number[]) => void
  abortControllerRef: { current: AbortController | null }
  replyLevel?: "default" | "high" | "max"
  handleRetryLoop: (
    responseJson: ResponseJson,
    opts: {
      uniquePages: number[]
      visualParts: ChatPart[]
      pagesToCapture: number[]
      systemInstruction: string
      recentMessages: { role: "user" | "model"; content: string }[]
      text: string
      searchTimedOut: boolean
    }
  ) => Promise<ResponseJson>
  handleSuccess: (
    responseJson: ResponseJson,
    uniquePages: number[],
    pagesToCapture: number[],
    currentSessionId: string | null
  ) => Promise<void>
}

// eslint-disable-next-line max-params -- this function's params map directly to its logical inputs
export async function executeSingleAttempt(
  text: string,
  usePrunedHistory: boolean,
  searchTimedOutRef: { value: boolean },
  currentSessionId: string | null,
  opts: ExecuteSingleAttemptOpts
): Promise<boolean> {
  const {
    currentPage, pageCount, outline, pinnedPages, activeVisualPages,
    extractPageText, searchPages, pdfDocument, documentFingerprint,
    messages, trimSlidingWindow, compressOldMessages, SLIDING_WINDOW,
    conversationMemory, setReferencedPages, setPinnedPages, setActiveVisualPages,
    abortControllerRef, handleRetryLoop, handleSuccess, replyLevel,
  } = opts

  assertGeminiApiKeys()

  const context = await gatherChatContext({
    text, currentPage, pageCount, outline, pinnedPages, activeVisualPages,
    extractPageText, searchPages, pdfDocument, documentFingerprint,
  })
  if (context.searchTimedOut) searchTimedOutRef.value = true

  console.debug(`[QuesterChat] Context gathered:`, {
    uniquePages: context.uniquePages,
    contextTextLength: context.contextText.length,
    pagesToCapture: context.pagesToCapture,
  })

  setReferencedPages(context.uniquePages)
  setPinnedPages([])
  setActiveVisualPages([])

  const recentMessages = trimSlidingWindow(messages, usePrunedHistory)
  if (!usePrunedHistory && messages.length > SLIDING_WINDOW) {
    compressOldMessages(messages)
  }

  const contents = createGeminiContents(recentMessages, text)
  const lastContent = contents[contents.length - 1]
  if (lastContent?.role === "user") {
    lastContent.parts.push(...context.visualParts)
  }

  const systemInstruction = buildAnswerSystemInstruction({
    currentPage, pageCount, outline: context.filteredOutline,
    contextText: context.contextText,
    conversationMemory: conversationMemory.current || undefined,
    searchTimedOut: searchTimedOutRef.value,
    replyLevel,
  })

  console.debug(`[QuesterChat] Sending request to Gemini...`, { systemInstruction, contents })

  const response = await fetchGeminiContent(
    buildGeminiRequestBody(recentMessages, context.visualParts, text, { systemInstruction, contents, abortSignal: abortControllerRef.current?.signal })
  )

  let responseJson = await parseGeminiResponse(response)

  responseJson = await handleRetryLoop(
    responseJson, { uniquePages: context.uniquePages, visualParts: context.visualParts, pagesToCapture: context.pagesToCapture, systemInstruction, recentMessages, text, searchTimedOut: searchTimedOutRef.value }
  )

  correctStepPages(responseJson.steps, context.contextText)

  await handleSuccess(responseJson, context.uniquePages, context.pagesToCapture, currentSessionId)
  return true
}


