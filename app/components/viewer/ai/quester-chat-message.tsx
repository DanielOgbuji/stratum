import { useState, useRef } from "react"
import { CheckIcon, CopyIcon, PlayIcon, SpeakerHighIcon, SpeakerXIcon, ArrowCounterClockwiseIcon, CircleNotchIcon, FileTextIcon, CameraIcon, CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"

import { Avatar, AvatarImage, AvatarFallback } from "~/components/ui/avatar"
import { Attachment, AttachmentGroup, AttachmentMedia, AttachmentContent, AttachmentTitle, AttachmentDescription, AttachmentTrigger } from "~/components/ui/attachment"
import { Bubble, BubbleContent } from "~/components/ui/bubble"
import { Message, MessageAvatar, MessageContent, MessageFooter } from "~/components/ui/message"
import type { AIChatMessage } from "~/components/viewer/ai/ai-chat-types"
import type { Step } from "~/hooks/ai/use-ai-chat-state"
import { FormattedText } from "~/components/ui/formatted-text"
import { AudioHighlightText } from "~/components/viewer/ai/audio-highlight-text"
import { VisualizationAttachments } from "~/components/viewer/ai/visualization-attachments"

interface SpeakingState {
  speakingText: string | null
  speakingCharIndex: number | null
  isSpeaking: boolean
  isSpeakingLoading: boolean
}

interface QuesterChatMessageProps {
  message: AIChatMessage
  align: "start" | "end"
  onCopy?: (text: string) => void
  onSpeak?: (text: string, steps?: Step[]) => void
  onRevert?: (index: number) => void
  onPageSelect?: (page: number) => void
  onStartStepper?: (steps: Step[]) => void
  onVisualizationClick?: (id: string) => void
  index: number
  speakingState?: SpeakingState
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* clipboard write failed — silently ignore */ }
  }
  return (
    <Button variant="ghost" size="icon-xs" onClick={handleCopy} aria-label={copied ? "Copied" : "Copy"}>
      {copied ? <CheckIcon /> : <CopyIcon />}
    </Button>
  )
}

function SpeakButton({
  text,
  onSpeak,
  isLoading,
  isSpeaking,
}: {
  text: string
  onSpeak?: (text: string) => void
  isLoading: boolean
  isSpeaking: boolean
}) {
  if (!onSpeak) return null

  let icon = <SpeakerHighIcon />
  if (isLoading) {
    icon = <CircleNotchIcon className="animate-spin" />
  } else if (isSpeaking) {
    icon = <SpeakerXIcon />
  }

  return (
    <Button
      variant="ghost"
      size="icon-xs"
      onClick={() => onSpeak(text)}
      aria-label={isSpeaking ? "Stop" : "Speak"}
    >
      {icon}
    </Button>
  )
}

export function QuesterChatMessage({
  message,
  align,
  onCopy: _onCopy,
  onSpeak,
  onRevert,
  onPageSelect,
  onStartStepper,
  onVisualizationClick,
  index,
  speakingState,
}: Readonly<QuesterChatMessageProps>) {
  const sources = message.sources
  const hasSources = !!sources && sources.length > 0
  const sourceRef = useRef<HTMLDivElement>(null)
  const scrollSources = (dir: "prev" | "next") => {
    sourceRef.current?.scrollBy({ left: dir === "next" ? 200 : -200, behavior: "smooth" })
  }
  const scrollToSource = (page: number) => {
    const el = sourceRef.current?.querySelector(`[data-page="${page}"]`) as HTMLElement | undefined
    el?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" })
    onPageSelect?.(page)
  }
  const isCurrentSpeech = speakingState?.speakingText === message.content

  return (
    <Message align={align}>
      {message.role === "model" && (
        <MessageAvatar className="bg-transparent">
            <Avatar size="sm">
              <AvatarImage src="/icons/quester.svg" alt="Quester" />
              <AvatarFallback>Q</AvatarFallback>
            </Avatar>
        </MessageAvatar>
      )}

      <MessageContent>
        {hasSources && sources && sources.length > 0 && (
          <div className="flex items-stretch gap-1">
            <Button variant="ghost" size="sm" className="h-auto self-stretch px-1.5 hover:bg-transparent hover:text-current dark:hover:bg-transparent transition-none" onClick={() => scrollSources("prev")}>
              <CaretLeftIcon />
            </Button>
            <AttachmentGroup ref={sourceRef}>
              {sources.map((src) => (
              <Attachment key={src.page} data-page={src.page} size="xs" orientation="vertical">
                <AttachmentMedia variant={src.hasImage ? "image" : "icon"}>
                  {src.hasImage ? <CameraIcon /> : <FileTextIcon />}
                </AttachmentMedia>
                <AttachmentContent>
                  <AttachmentTitle>p. {src.page}</AttachmentTitle>
                  <AttachmentDescription>
                    {src.hasImage ? "Text + Image" : "Text Only"}
                  </AttachmentDescription>
                </AttachmentContent>
                {onPageSelect && (
                  <AttachmentTrigger
                    aria-label={`Go to page ${src.page}`}
                    onClick={() => scrollToSource(src.page)}
                  />
                )}
              </Attachment>
            ))}
          </AttachmentGroup>
            <Button variant="ghost" size="sm" className="h-auto self-stretch px-1.5 hover:bg-transparent hover:text-current dark:hover:bg-transparent transition-none" onClick={() => scrollSources("next")}>
              <CaretRightIcon />
            </Button>
          </div>
        )}

        <Bubble variant={message.role === "user" ? "default" : "ghost"}>
          <BubbleContent>
            {message.role === "model" && !message.isSystem ? (
              <>
                <AudioHighlightText
                  content={message.content}
                  speakingText={speakingState?.speakingText ?? null}
                  speakingCharIndex={speakingState?.speakingCharIndex ?? null}
                  onVisualizationClick={onVisualizationClick}
                />
                {(message.model ?? message.keyName) && (
                  <span className="text-[10px] italic text-muted-foreground/60 ml-1">
                    — {message.model ?? "Unknown"}{message.keyName ? ` (${message.keyName})` : ""}
                  </span>
                )}
              </>
            ) : (
              <FormattedText content={message.content} onVisualizationClick={onVisualizationClick} />
            )}
            {message.visualizations && message.visualizations.length > 0 && (
              <VisualizationAttachments
                visualizations={message.visualizations}
                onSelect={onVisualizationClick ?? (() => undefined)}
              />
            )}
          </BubbleContent>
        </Bubble>

        <MessageFooter className="gap-0 items-center">
          <CopyButton text={message.content} />
          {message.role === "user" && onRevert && (
            <Button variant="ghost" size="icon-xs" onClick={() => onRevert(index)} aria-label="Revert">
              <ArrowCounterClockwiseIcon />
            </Button>
          )}
          {message.role === "model" && !message.isSystem && (
            <SpeakButton
              text={message.content}
              onSpeak={(txt) => onSpeak?.(txt, message.steps)}
              isLoading={isCurrentSpeech && !!speakingState?.isSpeakingLoading}
              isSpeaking={isCurrentSpeech && !!speakingState?.isSpeaking}
            />
          )}
          {message.role === "model" && !message.isSystem && message.steps && message.steps.length > 0 && (
              <Button variant="link" size="sm" className="text-sidebar-primary" onClick={() => message.steps && onStartStepper?.(message.steps)} aria-label="Play steps">
                <PlayIcon className="size-3" />
                Steps ({message.steps.length})
              </Button>
            )}
          <span className="text-xs text-muted-foreground ml-1">
            {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </MessageFooter>
      </MessageContent>
    </Message>
  )
}
