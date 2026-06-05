import * as React from "react"

interface UseAiMessageComposerParams {
  inputText: string
  isLoading: boolean
  isListening: boolean
  onSendMessage: (text: string) => void
}

export function useAiMessageComposer({
  inputText,
  isLoading,
  isListening,
  onSendMessage,
}: UseAiMessageComposerParams) {
  const trimmedInput = inputText.trim()
  const canSend = Boolean(trimmedInput) && !isLoading && !isListening

  const handleSubmit = React.useCallback(
    (event: React.SubmitEvent<HTMLFormElement>) => {
      event.preventDefault()

      if (trimmedInput) {
        onSendMessage(inputText)
      }
    },
    [inputText, onSendMessage, trimmedInput]
  )

  return { canSend, handleSubmit }
}
