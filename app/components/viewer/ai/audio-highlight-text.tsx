import React, { useMemo } from "react"
import { FormattedText } from "~/components/ui/formatted-text"

interface AudioHighlightTextProps {
  content: string
  speakingText: string | null
  speakingCharIndex: number | null
  className?: string
}

export const AudioHighlightText = React.memo(function AudioHighlightText({
  content,
  speakingText,
  speakingCharIndex,
  className = "",
}: Readonly<AudioHighlightTextProps>) {
  const isCurrentSpeech = speakingText === content && speakingCharIndex !== null

  // Clean the text exactly as the speech generator does
  const cleanContent = useMemo(() => {
    if (!content) return ""
    return content
      .replace(/\$/g, "")
      .replace(/\\[a-zA-Z]+\{(.*?)\}/g, "$1")
      .replace(/\\[a-zA-Z]+/g, " ")
      .replace(/[\{\}]/g, "")
      .replace(/_/g, " ")
      .replace(/[\*\#`\[\]]/g, "")
      .replace(/\s+/g, " ")
      .trim()
  }, [content])

  // Split both clean and rich content into sentences
  const splitIntoSentences = (text: string) => {
    if (!text) return []
    const matches = text.match(/[^.!?]+[.!?]*\s*/g)
    return matches || [text]
  }

  const cleanSentences = useMemo(() => splitIntoSentences(cleanContent), [cleanContent])
  const richSentences = useMemo(() => {
    if (!content) return []
    const matches = content.match(/[^.!?]+[.!?]*\s*/g)
    return matches || [content]
  }, [content])

  const activeIndex = useMemo(() => {
    if (!isCurrentSpeech || speakingCharIndex === null) return -1

    let currentCharCount = 0
    for (let i = 0; i < cleanSentences.length; i++) {
      const start = currentCharCount
      currentCharCount += cleanSentences[i].length
      const end = currentCharCount
      if (speakingCharIndex >= start && speakingCharIndex < end) {
        return i
      }
    }
    // Fallback if index exceeds the clean content length
    if (speakingCharIndex >= currentCharCount && cleanSentences.length > 0) {
      return cleanSentences.length - 1
    }
    return -1
  }, [isCurrentSpeech, speakingCharIndex, cleanSentences])

  if (!isCurrentSpeech || richSentences.length === 0) {
    return <FormattedText content={content} className={className} />
  }

  const renderedSentences = richSentences.map((sentence, idx) => {
    // If rich and clean sentence counts mismatched, fall back to simple highlighting of the active index
    // or if they are equal, they map 1-to-1 perfectly.
    const isActive = idx === activeIndex
    const isPast = idx < activeIndex

    let colorClass = "text-muted-foreground/40 transition-colors duration-300 inline"
    if (isActive) {
      colorClass = "text-foreground font-semibold transition-colors duration-300 inline"
    } else if (isPast) {
      colorClass = "text-foreground/90 font-medium transition-colors duration-300 inline"
    }

    return (
      <span key={idx} className={colorClass}>
        <FormattedText content={sentence} className="inline [&_p]:inline [&_div]:inline" />
      </span>
    )
  })

  return (
    <div className={`prose prose-sm dark:prose-invert max-w-none text-xs leading-relaxed ${className}`}>
      <p className="mb-2 last:mb-0 leading-normal">
        {renderedSentences}
      </p>
    </div>
  )
})
