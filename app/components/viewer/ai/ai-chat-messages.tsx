import { useState, type RefObject } from "react"
import { CircleNotchIcon, CopyIcon, CheckIcon, PlayIcon, SpeakerHighIcon, SpeakerXIcon, ArrowCounterClockwiseIcon } from "@phosphor-icons/react"
import { ScrollArea } from "~/components/ui/scroll-area"
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "~/components/ui/popover"
import type { AIChatMessage } from "~/components/viewer/ai/ai-chat-types"
import type { Step } from "~/hooks/ai/use-ai-chat-state"
import { FormattedText } from "~/components/ui/formatted-text"
import { AudioHighlightText } from "~/components/viewer/ai/audio-highlight-text"

interface AIChatMessagesProps {
  messages: AIChatMessage[]
  isLoading: boolean
  scrollRef: RefObject<HTMLDivElement | null>
  onPageSelect?: (page: number) => void
  onStartStepper?: (steps: Step[]) => void
  onSpeak?: (text: string, steps?: Step[]) => void
  isSpeakingLoading?: boolean
  isSpeaking?: boolean
  speakingText?: string | null
  speakingCharIndex?: number | null
  onRevertMessage?: (index: number) => void
}

function CopyButton({ text }: Readonly<{ text: string }>) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error("Failed to copy text:", err)
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center justify-center hover:text-primary transition-colors cursor-pointer focus-visible:outline-none text-muted-foreground"
      title={copied ? "Copied to Clipboard" : "Copy Message Text"}
    >
      {copied ? (
        <CheckIcon className="size-3 text-primary" />
      ) : (
        <CopyIcon className="size-3" />
      )}
    </button>
  )
}

function SpeakButton({
  text,
  onSpeak,
  isLoading,
  isSpeaking,
}: Readonly<{
  text: string
  onSpeak?: (text: string) => void
  isLoading: boolean
  isSpeaking: boolean
}>) {
  if (!onSpeak) return null

  let buttonClass = "inline-flex items-center justify-center hover:text-sidebar-primary transition-colors cursor-pointer focus-visible:outline-none text-muted-foreground"
  if (isLoading) {
    buttonClass = "inline-flex items-center justify-center hover:text-sidebar-primary transition-colors cursor-pointer focus-visible:outline-none text-sidebar-primary cursor-wait"
  } else if (isSpeaking) {
    buttonClass = "inline-flex items-center justify-center hover:text-sidebar-primary transition-colors cursor-pointer focus-visible:outline-none text-sidebar-primary"
  }

  let buttonTitle = "Speak Message"
  if (isLoading) {
    buttonTitle = "Loading Audio..."
  } else if (isSpeaking) {
    buttonTitle = "Stop Playing"
  }

  let icon = <SpeakerHighIcon className="size-3" />
  if (isLoading) {
    icon = <CircleNotchIcon className="size-3 animate-spin text-primary" />
  } else if (isSpeaking) {
    icon = <SpeakerXIcon className="size-3" />
  }

  return (
    <button
      type="button"
      onClick={() => onSpeak(text)}
      className={buttonClass}
      title={buttonTitle}
    >
      {icon}
    </button>
  )
}

export function AIChatMessages({
  messages,
  isLoading,
  scrollRef,
  onPageSelect,
  onStartStepper,
  onSpeak,
  isSpeakingLoading = false,
  isSpeaking = false,
  speakingText = null,
  speakingCharIndex = null,
  onRevertMessage,
}: Readonly<AIChatMessagesProps>) {
  return (
    <div className="min-h-0 flex-1">
      <ScrollArea className="h-full p-3">
        <div className="flex flex-col gap-3">
          {messages.map((message, index) => {
            const isSystemAction =
              message.role === "model" &&
              message.content?.startsWith("*(") &&
              message.content?.endsWith(")*")

            let messageStyle = "border-transparent bg-muted text-foreground"
            if (message.role === "user") {
              messageStyle = "border-transparent bg-primary text-primary-foreground"
            } else if (isSystemAction) {
              messageStyle = "border-dashed border-border/80 bg-muted/40 text-muted-foreground/80 italic"
            }

            return (
              <div
                key={`${message.role}-${message.timestamp.getTime()}-${index}`}
                className={`flex max-w-[85%] flex-col gap-1 ${
                  message.role === "user"
                    ? "items-end self-end"
                    : "items-start self-start"
                }`}
              >
                <div
                  className={`rounded-none border p-2.5 text-xs ${messageStyle}`}
                >
                  {message.role === "model" && !isSystemAction ? (
                    <AudioHighlightText
                      content={message.content}
                      speakingText={speakingText}
                      speakingCharIndex={speakingCharIndex}
                    />
                  ) : (
                    <FormattedText content={message.content} />
                  )}
                </div>
                {message.role === "model" && !isSystemAction && (
                  <div
                    className="-mt-1 ml-3 w-0 h-0
                      border-l-[6px] border-l-transparent
                      border-r-[6px] border-r-transparent
                      border-t-[7px] border-t-muted"
                  />
                )}
                {message.role === "user" && (
                  <div
                    className="-mt-1 mr-3 w-0 h-0
                      border-l-[6px] border-l-transparent
                      border-r-[6px] border-r-transparent
                      border-t-[7px] border-t-primary"
                  />
                )}
                <span className="text-[10px] text-muted-foreground select-none flex items-center flex-wrap gap-y-1 gap-x-2">
                  {message.role === "user" && <CopyButton text={message.content} />}
                  {message.role === "user" && onRevertMessage && (
                    <button
                      type="button"
                      onClick={() => onRevertMessage(index)}
                      className="inline-flex items-center justify-center hover:text-primary transition-colors cursor-pointer focus-visible:outline-none text-muted-foreground"
                      title="Revert and edit this message"
                    >
                      <ArrowCounterClockwiseIcon className="size-3" />
                    </button>
                  )}
                  <span>
                    {message.timestamp.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  
                  {message.role !== "user" && !isSystemAction && <CopyButton text={message.content} />}
                  {message.role === "model" && !isSystemAction && (
                    <SpeakButton
                      text={message.content}
                      onSpeak={(txt) => onSpeak?.(txt, message.steps)}
                      isLoading={speakingText === message.content && isSpeakingLoading}
                      isSpeaking={speakingText === message.content && isSpeaking}
                    />
                  )}

                  {message.role === "model" && !isSystemAction && message.steps && message.steps.length > 0 && (
                    <>
                      <span className="text-muted-foreground/60">•</span>
                      <button
                        type="button"
                        onClick={() => onStartStepper?.(message.steps!)}
                        className="inline-flex items-center gap-1 hover:text-primary transition-colors cursor-pointer focus-visible:outline-none text-[9px] font-semibold text-sidebar-primary"
                        title="Play Step-by-Step Guide"
                      >
                        <PlayIcon className="size-3" />
                        <span>Play Steps ({message.steps.length})</span>
                      </button>
                      <span className="text-muted-foreground/60">•</span>
                    </>
                  )}

                  {message.role === "model" && !isSystemAction && (message.model || message.keyName) && (
                    <span className="text-[9px] italic text-muted-foreground/60 capitalize">
                      {message.model || "Unknown Model"}{message.keyName ? ` (${message.keyName})` : ""}
                    </span>
                  )}
                
                {message.role === "model" && message.sources && message.sources.length > 0 && (
                  <>
                    <span className="text-muted-foreground/60">•</span>
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          className="hover:text-primary transition-colors font-semibold underline underline-offset-2 cursor-pointer focus-visible:outline-none text-[9px]"
                        >
                          Sources ({message.sources.length})
                        </button>
                      </PopoverTrigger>
                      <PopoverContent align="start" className="w-48 p-2.5">
                        <PopoverHeader className="mb-1.5">
                          <PopoverTitle className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                            Referenced Pages
                          </PopoverTitle>
                        </PopoverHeader>
                        <div className="flex flex-col gap-1 font-mono text-[9px]">
                          {message.sources.map((src) => (
                            <div
                              key={src.page}
                              className="flex items-center justify-between border-b border-border/40 pb-1 last:border-0 last:pb-0"
                            >
                              <button
                                type="button"
                                onClick={() => onPageSelect?.(src.page)}
                                className="text-foreground font-semibold hover:text-primary italic hover:underline cursor-pointer transition-colors"
                              >
                                p. {src.page}
                              </button>
                              <span className="text-[7.5px] uppercase font-sans tracking-wide">
                                {src.hasImage ? (
                                  <span className="bg-sidebar-primary/10 text-sidebar-primary px-1 py-px font-semibold">Text + Image</span>
                                ) : (
                                  <span className="bg-muted text-muted-foreground px-1 py-px font-medium">Text Only</span>
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </>
                )}
              </span>
              </div>
            )
          })}
          {isLoading && (
            <div className="flex items-center gap-2 self-start rounded-none border border-border bg-muted p-2.5 text-xs text-muted-foreground">
              <span className="t-shimmer text-medium" data-text="Thinking...">Thinking...</span>
            </div>
          )}
          <div ref={scrollRef} />
        </div>
      </ScrollArea>
    </div>
  )
}
