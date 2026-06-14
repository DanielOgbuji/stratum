export function getGeminiApiKeys(): string[] {
  return [
    import.meta.env.VITE_GEMINI_API_KEY_1,
    import.meta.env.VITE_GEMINI_API_KEY_2,
    import.meta.env.VITE_GEMINI_API_KEY_3,
    import.meta.env.VITE_GEMINI_API_KEY_4,
    import.meta.env.VITE_GEMINI_API_KEY_5,
    import.meta.env.VITE_GEMINI_API_KEY_6,
    import.meta.env.VITE_GEMINI_API_KEY_7,
    import.meta.env.VITE_GEMINI_API_KEY_8,
    import.meta.env.VITE_GEMINI_API_KEY_9,
    import.meta.env.VITE_GEMINI_API_KEY_10,
    import.meta.env.VITE_GEMINI_API_KEY,
  ].filter(Boolean) as string[]
}

export function assertGeminiApiKeys() {
  const keys = getGeminiApiKeys()
  if (keys.length === 0) {
    throw new Error(
      "No Gemini API keys found. Please set VITE_GEMINI_API_KEY_1..10 or VITE_GEMINI_API_KEY."
    )
  }
  return keys
}

const ENV_KEY_MAP = [
  import.meta.env.VITE_GEMINI_API_KEY_1,
  import.meta.env.VITE_GEMINI_API_KEY_2,
  import.meta.env.VITE_GEMINI_API_KEY_3,
  import.meta.env.VITE_GEMINI_API_KEY_4,
  import.meta.env.VITE_GEMINI_API_KEY_5,
  import.meta.env.VITE_GEMINI_API_KEY_6,
  import.meta.env.VITE_GEMINI_API_KEY_7,
  import.meta.env.VITE_GEMINI_API_KEY_8,
  import.meta.env.VITE_GEMINI_API_KEY_9,
  import.meta.env.VITE_GEMINI_API_KEY_10,
  import.meta.env.VITE_GEMINI_API_KEY,
] as const

const KEY_NAMES = [
  "Key 1", "Key 2", "Key 3", "Key 4", "Key 5",
  "Key 6", "Key 7", "Key 8", "Key 9", "Key 10",
  "Default Key",
] as const

export function resolveKeyName(apiKey: string, fallbackIdx?: number): string {
  const idx = ENV_KEY_MAP.findIndex((v) => v === apiKey)
  if (idx >= 0) return KEY_NAMES[idx]
  if (fallbackIdx !== undefined) return `Key ${fallbackIdx + 1}`
  return "Unknown"
}
