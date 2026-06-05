import type { RefObject } from "react"
import { CircleNotchIcon } from "@phosphor-icons/react"
import { ScrollArea } from "~/components/ui/scroll-area"
import type { AIChatMessage } from "~/components/viewer/ai/ai-chat-types"


interface AIChatMessagesProps {
  messages: AIChatMessage[]
  isLoading: boolean
  scrollRef: RefObject<HTMLDivElement | null>
}

export function AIChatMessages({
  messages,
  isLoading,
  scrollRef,
}: Readonly<AIChatMessagesProps>) {
  return (
    <div className="min-h-0 flex-1">
      <ScrollArea className="h-full p-3">
        <div className="flex flex-col gap-3">
          {messages.map((message, index) => (
            <div
              key={`${message.role}-${message.timestamp.getTime()}-${index}`}
              className={`flex max-w-[85%] flex-col gap-1 ${
                message.role === "user"
                  ? "items-end self-end"
                  : "items-start self-start"
              }`}
            >
              <div
                className={`rounded-none border p-2.5 text-xs ${
                  message.role === "user"
                     ? "border-transparent bg-primary text-primary-foreground"
                     : "border-border bg-muted text-foreground"
                }`}
              >
                <div>{message.content}</div>
              </div>
              <span className="text-[10px] text-muted-foreground select-none">
                {message.timestamp.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {message.role === "model" && (message.model || message.keyName) && (
                  <span className="ml-1 text-[9px] text-muted-foreground/60 capitalize">
                    • {message.model || "Unknown Model"}{message.keyName ? ` (${message.keyName})` : ""}
                  </span>
                )}
              </span>
            </div>
          ))}
          {isLoading && (
            <div className="flex items-center gap-2 self-start rounded-none border border-border bg-muted p-2.5 text-xs text-muted-foreground">
              <CircleNotchIcon className="size-3.5 animate-spin text-primary" />
              <span>Thinking...</span>
            </div>
          )}
          <div ref={scrollRef} />
        </div>
      </ScrollArea>
    </div>
  )
}
