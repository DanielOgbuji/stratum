import type { Step } from "~/hooks/ai/use-ai-chat-state"

export interface HighlightResult {
  snippet: string
  pageNumber: number
  matched: boolean
}

export interface VisualizationItem {
  id: string
  type: "diagram" | "math-plot" | "chart" | "table"
  title: string
  syntax?: string
  code?: string
  equations?: string[]
  xRange?: [number, number]
  yRange?: [number, number]
  chartType?: "pie" | "donut" | "bar" | "line"
  data?: { name: string; value: number; [key: string]: unknown }[]
  headers?: string[]
  rows?: string[][]
}

export interface AIChatMessage {
  role: "user" | "model"
  content: string
  timestamp: Date
  isSystem?: boolean
  highlight?: HighlightResult | null
  steps?: Step[]
  model?: string
  keyName?: string
  sources?: { page: number; hasImage: boolean }[]
  visualizations?: VisualizationItem[]
}

export type AIQuickAction = "page" | "outline"

export type ReplyLevel = "default" | "high" | "max"
