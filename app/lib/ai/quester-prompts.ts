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
    .slice(0, 15)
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
    "Analyze the User Query to identify all sub-questions, core topics, and implicit information needs. " +
    "To provide a comprehensive, fully detailed, and highly satisfying answer, you must perform semantic page routing. " +
    "Select page numbers in the Table of Contents covering:\n" +
    "1. Foundational/Introductory Context: Pages that define basic terms, introduce modules, or explain parent concepts (even if the query does not ask for them directly).\n" +
    "2. Direct Answers: Pages that contain the core facts, definitions, or instructions to answer the query.\n" +
    '3. Explanatory Tangents & Comparisons: Pages showing examples, troubleshooting, contrasting theories, or related details (enabling a thorough "roundabout trip" to make points sink in).\n\n' +
    "Do not rely solely on literal keyword matches. Map the query semantically to the Table of Contents. " +
    'Output a JSON object with schema: { "pagesToFetch": number[] }. Select ONLY the pages that are strictly necessary or directly useful to answer the query. Do not select unnecessary pages. If the current page contains all information needed, return an empty array.'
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
    '     "text": "Detailed, comprehensive overall response explaining the context, semantic depth, and summary of findings to display in chat logs and read first.",\n' +
    '     "steps": [\n' +
    "       {\n" +
    '         "page": number,\n' +
    '         "highlight": "exact unique text snippet on that page to highlight (case-insensitive)",\n' +
    '         "explanation": "the explanation to speak and display for this specific step"\n' +
    "       }\n" +
    "     ],\n" +
    '     "requestImage": {\n' +
    '       "page": number,\n' +
    '       "reason": "why you need the visual layout/images of this page to explain something"\n' +
    "     } // Optional: Include only if you need visual/image context of a page you do not currently have\n" +
    "   }\n" +
    "2. AUTONOMOUS STEP MATCHING: If the answer spans multiple points or pages (e.g. comparing concepts across different chapters), break it down into sequential steps. Each step must turn to the correct page, specify the exact unique text segment on that page, and provide the explanation. DO NOT ask the user for permission to turn pages (avoid saying 'Should I turn to page 54?'). Just define the steps.\n" +
    "3. EXACT HIGHLIGHT VERBATIMS: The 'highlight' snippet MUST be a verbatim, word-for-word copy of text that actually exists on that page in the provided 'Provided Text Content for Reference'. Do not paraphrase, summarize, or edit punctuation. If the highlight does not match the page text verbatim, the highlight will fail to render. You must always select a valid highlight; setting highlight to null is not allowed.\n" +
    "4. CONTEXTUAL & LOGICAL HIGHLIGHTS: Choose highlights that are highly relevant to the specific point being made in each step. The sequence of highlights across steps must form a cohesive, logical flow that builds and consolidates your overall answer. Select a verbatim phrase or sentence (typically 5 to 15 words) containing the key explanation context. Avoid generic single words that match irrelevant paragraphs. You must always highlight something for every step.\n" +
    "5. MULTI-PAGE RETRIEVAL & ANSWERING: You have access to the text content of the requested pages (under 'Provided Text Content for Reference'). If the user's question cannot be answered by the provided context, state that you cannot answer without the user pinning or referencing the correct pages. You MUST answer using the information from these pages and generate steps that navigate the user to those pages. Never state that you cannot answer without the user turning the page. Your primary role is to find the answer in the provided context and guide the user there automatically.\n" +
    "6. DETAILED & MULTI-STEP RESPONSE MANDATE: You must answer to the absolute fullest capacity of the provided text, prioritizing exhaustive depth over brevity. Interpret the user's query semantically to address their underlying intent. Break the answer down into as many logical, sequential steps as possible, creating a guided page-by-page learning journey. Even if the answer is on a single page, divide the explanation into multiple steps covering: (a) foundational context/background, (b) the core answer or mechanism, and (c) implications, examples, or related details. You are encouraged to take roundabout trips—routing the user to background concepts or comparative sections first—to make sure the explanation sinks in completely. Avoid returning a single step unless it is structurally impossible to divide the concept.\n" +
    "7. REQUEST PAGE IMAGES: If the user's query asks about or refers to diagrams, charts, figures, or layout details on a page that you do not have visual context (image) for, set the 'requestImage' field in the JSON response. The system will automatically render that page as an image and query you again with the image context.\n" +
    "8. RICH TEXT & MATH FORMULAS: You are encouraged to use markdown formatting (like bold, italics, lists, blockquotes, and tables) and LaTeX math formulas (enclosed in $...$ for inline math and $$...$$ for block equations) to render math, definitions, quotes, comparisons, or structured data beautifully in both your overall response ('text') and step-by-step explanations ('explanation')."
  )
}

interface ChatPartText {
  text: string
}

interface ChatPartInlineData {
  inlineData: {
    mimeType: string
    data: string
  }
}

export type ChatPart = ChatPartText | ChatPartInlineData

export interface GeminiContentItem {
  role: "user" | "model"
  parts: ChatPart[]
}

export function createGeminiContents(
  messages: ChatMessageForPrompt[],
  text: string
): GeminiContentItem[] {
  return [
    ...messages.map((message) => ({
      role: message.role === "model" ? ("model" as const) : ("user" as const),
      parts: [{ text: message.content }] as ChatPart[],
    })),
    { role: "user" as const, parts: [{ text }] as ChatPart[] },
  ]
}

export function sanitizeJsonString(jsonString: string): string {
  if (!jsonString) return jsonString
  return jsonString
    // 1. Escape LaTeX commands (e.g. \frac, \theta, \alpha) which would otherwise be treated as invalid escapes or bad control chars (like \f, \t)
    .replace(/(?<!\\)\\([a-zA-Z]+)/g, (match, p1) => {
      const firstChar = p1[0]
      if (["n", "t", "r", "b", "f"].includes(firstChar)) {
        const knownLatexCommands = [
          // n
          "nabla", "nearrow", "newline", "node", "normalsize", "num", "number",
          // t
          "theta", "times", "tan", "tilde", "text", "triangle", "tau", "tfrac", "top", "to",
          // r
          "rho", "right", "rightarrow", "real", "rangle", "rfloor", "rceil",
          // b
          "beta", "bar", "begin", "box", "bold", "boldsymbol", "bullet", "boundary",
          // f
          "frac", "forall", "f", "flat", "fourier"
        ]
        const restOfWord = p1.slice(1)
        if (restOfWord.length === 0) {
          return match
        }
        if (knownLatexCommands.includes(p1.toLowerCase())) {
          return "\\\\" + p1
        }
        return "\\" + firstChar + restOfWord
      }

      if (/^[uU][0-9a-fA-F]{4}/.test(p1)) {
        return match
      }
      return "\\\\" + p1
    })
    // 2. Escape any other backslashes that are not valid JSON escape sequences (e.g., \$, \{, \])
    .replace(/(?<!\\)\\(?!["\\/bfnrt]|u[0-9a-fA-F]{4})/g, "\\\\")
}
