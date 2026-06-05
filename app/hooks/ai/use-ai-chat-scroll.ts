import * as React from "react"

interface UseAiChatScrollParams {
  messages: unknown[]
  isLoading: boolean
  isListening: boolean
}

export function useAiChatScroll({
  messages,
  isLoading,
  isListening,
}: UseAiChatScrollParams) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null)

  React.useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isLoading, isListening])

  return scrollRef
}
