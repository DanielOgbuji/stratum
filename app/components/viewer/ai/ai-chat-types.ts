import type { Step } from "~/hooks/ai/use-ai-chat-state"

export interface HighlightResult {
  snippet: string
  pageNumber: number
  matched: boolean
}

export interface AIChatMessage {
  role: "user" | "model"
  content: string
  timestamp: Date
  highlight?: HighlightResult | null
  steps?: Step[]
  model?: string
  keyName?: string
  sources?: { page: number; hasImage: boolean }[]
}

export type AIQuickAction = "page" | "outline"
