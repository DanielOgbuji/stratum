import { useEffect, useRef } from "react"
import { CircleNotchIcon } from "@phosphor-icons/react"
import { MessageScrollerProvider, MessageScroller, MessageScrollerViewport, MessageScrollerContent, MessageScrollerItem, MessageScrollerButton, useMessageScroller } from "~/components/ui/message-scroller"
import { Marker, MarkerIcon, MarkerContent } from "~/components/ui/marker"
import { Spinner } from "~/components/ui/spinner"
import type { AIChatMessage } from "~/components/viewer/ai/ai-chat-types"
import type { Step } from "~/hooks/ai/use-ai-chat-state"
import { QuesterChatMessage } from "~/components/viewer/ai/quester-chat-message"

function isSystemMessage(msg: AIChatMessage): boolean {
  return msg.role === "model" && msg.content?.startsWith("*(") && msg.content?.endsWith(")*")
}

interface AIChatMessagesProps {
  messages: AIChatMessage[]
  isLoading: boolean
  onPageSelect?: (page: number) => void
  onStartStepper?: (steps: Step[]) => void
  onSpeak?: (text: string, steps?: Step[]) => void
  isSpeakingLoading?: boolean
  isSpeaking?: boolean
  speakingText?: string | null
  speakingCharIndex?: number | null
  onRevertMessage?: (index: number) => void
  onVisualizationClick?: (id: string) => void
}

function ChatScrollManager({ messagesCount }: { messagesCount: number }) {
  const { scrollToEnd } = useMessageScroller()
  const prevCountRef = useRef(messagesCount)

  useEffect(() => {
    if (messagesCount > prevCountRef.current) {
      scrollToEnd({ behavior: "smooth" })
    }
    prevCountRef.current = messagesCount
  }, [messagesCount, scrollToEnd])

  return null
}

export function AIChatMessages({
  messages,
  isLoading,
  onPageSelect,
  onStartStepper,
  onSpeak,
  isSpeakingLoading = false,
  isSpeaking = false,
  speakingText = null,
  speakingCharIndex = null,
  onRevertMessage,
  onVisualizationClick,
}: Readonly<AIChatMessagesProps>) {
  return (
    <MessageScrollerProvider
      autoScroll
      defaultScrollPosition="end"
    >
      <ChatScrollManager messagesCount={messages.length} />
      <MessageScroller className="flex-1">
        <MessageScrollerViewport>
          <div className="sticky top-0 z-10 h-3 -mb-3 border-t dark:border-t-border/50 bg-linear-to-b from-black/10 dark:from-black/20 to-transparent pointer-events-none" />
          <MessageScrollerContent aria-busy={isLoading} className="p-4">
            {messages.map((message, index) => {
              const id = `msg-${message.role}-${message.timestamp.getTime()}-${index}`

              if (isSystemMessage(message)) {
                return (
                  <MessageScrollerItem key={id} messageId={id}>
                    <Marker variant="border">
                      <MarkerIcon>
                        <CircleNotchIcon className="size-3.5" />
                      </MarkerIcon>
                      <MarkerContent>{message.content}</MarkerContent>
                    </Marker>
                  </MessageScrollerItem>
                )
              }

              return (
                <MessageScrollerItem
                  key={id}
                  messageId={id}
                >
                  <QuesterChatMessage
                    message={message}
                    align={message.role === "user" ? "end" : "start"}
                    onCopy={(text) => navigator.clipboard.writeText(text)}
                    onSpeak={onSpeak}
                    onRevert={onRevertMessage}
                    onPageSelect={onPageSelect}
                    onStartStepper={onStartStepper}
                    onVisualizationClick={onVisualizationClick}
                    index={index}
                    speakingState={{
                      speakingText: speakingText ?? null,
                      speakingCharIndex: speakingCharIndex ?? null,
                      isSpeaking,
                      isSpeakingLoading,
                    }}
                  />
                </MessageScrollerItem>
              )
            })}

            {isLoading && (
              <MessageScrollerItem messageId="thinking-indicator">
                <Marker role="status">
                  <MarkerIcon>
                    <Spinner />
                  </MarkerIcon>
                  <MarkerContent>Thinking...</MarkerContent>
                </Marker>
              </MessageScrollerItem>
            )}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton />
      </MessageScroller>
    </MessageScrollerProvider>
  )
}
