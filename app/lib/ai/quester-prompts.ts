import type { ResolvedOutlineItem } from "~/hooks/use-stratum-viewer"
import { flattenResolvedOutline } from "~/lib/pdf-outline"

interface ChatMessageForPrompt {
  role: "user" | "model"
  content: string
}

interface BuildPlannerPromptParams {
  text: string
  currentPage: number
  outline: ResolvedOutlineItem[] | null
}

interface BuildAnswerSystemInstructionParams {
  currentPage: number
  pageCount: number
  outline: ResolvedOutlineItem[] | null
  contextText: string
}

export function outlineForPrompt(outline: ResolvedOutlineItem[] | null) {
  return flattenResolvedOutline(outline).map((item) => ({
    title: item.title,
    page: item.pageNumber,
  }))
}

export function parsePinnedPageMentions(text: string, pageCount: number) {
  const pageMatches = text.match(/@\d+/g)
  if (!pageMatches) return []

  return pageMatches
    .map((match) => Number.parseInt(match.substring(1), 10))
    .filter((pageNumber) => pageNumber >= 1 && pageNumber <= pageCount)
}

export function normalizePagesToFetch(pages: number[], pageCount: number) {
  return Array.from(new Set(pages))
    .filter((pageNumber) => pageNumber >= 1 && pageNumber <= pageCount)
    .slice(0, 10)
}

export function buildPlannerPrompt({
  text,
  currentPage,
  outline,
}: BuildPlannerPromptParams) {
  return (
    `User Query: "${text}"\n` +
    `Current Page: ${currentPage}\n` +
    `Table of Contents:\n${JSON.stringify(outlineForPrompt(outline))}\n\n` +
    'Analyze the User Query to identify all sub-questions or topics. For each topic, find the most relevant section page numbers in the Table of Contents. You must fetch pages covering all parts of the query (e.g. definitions and sub-topics like conduction/convection/radiation). Output a JSON object with schema: { "pagesToFetch": number[] }. Choose at most 10 pages.'
  )
}

export function buildAnswerSystemInstruction({
  currentPage,
  pageCount,
  outline,
  contextText,
}: BuildAnswerSystemInstructionParams) {
  return (
    "You are Quester, the AI assistant integrated into a high-fidelity 3D Flipbook viewer.\n" +
    "You assist users in understanding the loaded document and navigating through it.\n" +
    `Current document state:\n` +
    `- Current Page: ${currentPage}\n` +
    `- Total Pages: ${pageCount}\n` +
    `- Outline/Table of Contents: ${JSON.stringify(outlineForPrompt(outline))}\n` +
    `- Provided Text Content for Reference:\n"""\n${contextText}\n"""\n\n` +
    "Rules:\n" +
    "1. You must respond in a valid JSON object matching this schema:\n" +
    "   {\n" +
    '     "text": "Overall summary response to display in chat logs and read first.",\n' +
    '     "steps": [\n' +
    "       {\n" +
    '         "page": number,\n' +
    '         "highlight": "exact unique text snippet on that page to highlight (case-insensitive)",\n' +
    '         "explanation": "the explanation to speak and display for this specific step"\n' +
    "       }\n" +
    "     ]\n" +
    "   }\n" +
    "2. AUTONOMOUS STEP MATCHING: If the answer spans multiple points or pages (e.g. comparing concepts across different chapters), break it down into sequential steps. Each step must turn to the correct page, specify the exact unique text segment on that page, and provide the explanation. DO NOT ask the user for permission to turn pages (avoid saying 'Should I turn to page 54?'). Just define the steps.\n" +
    "3. EXACT HIGHLIGHT VERBATIMS: The 'highlight' snippet MUST be a verbatim, word-for-word copy of text that actually exists on that page in the provided 'Provided Text Content for Reference'. Do not paraphrase, summarize, or edit punctuation. If the highlight does not match the page text verbatim, the highlight will fail to render. You must always select a valid highlight; setting highlight to null is not allowed.\n" +
    "4. CONTEXTUAL & LOGICAL HIGHLIGHTS: Choose highlights that are highly relevant to the specific point being made in each step. The sequence of highlights across steps must form a cohesive, logical flow that builds and consolidates your overall answer. Select a verbatim phrase or sentence (typically 5 to 15 words) containing the key explanation context. Avoid generic single words that match irrelevant paragraphs. You must always highlight something for every step.\n" +
    "5. MULTI-PAGE RETRIEVAL & ANSWERING: You have access to the text content of the requested pages (under 'Provided Text Content for Reference'). If the user's question cannot be answered by the provided context, state that you cannot answer without the user pinning or referencing the correct pages. You MUST answer using the information from these pages and generate steps that navigate the user to those pages. Never state that you cannot answer without the user turning the page. Your primary role is to find the answer in the provided context and guide the user there automatically.\n" +
    "6. If no multi-part steps are needed, provide a single step for the current page."
  )
}

export function createGeminiContents(
  messages: ChatMessageForPrompt[],
  text: string
) {
  return [
    ...messages.map((message) => ({
      role: message.role === "model" ? "model" : "user",
      parts: [{ text: message.content }],
    })),
    { role: "user", parts: [{ text }] },
  ]
}
