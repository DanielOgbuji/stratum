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

  // Split into sentences using a regex that keeps the punctuation in the sentences
  const sentenceMatches = useMemo(() => {
    if (!content) return []
    // Match sentences ending with . ! or ? including the trailing punctuation
    const matches = content.match(/[^.!?]+[.!?]*\s*/g)
    return matches || [content]
  }, [content])

  if (!isCurrentSpeech || sentenceMatches.length <= 1) {
    return <FormattedText content={content} className={className} />
  }

  // Determine character boundaries for each sentence to map speakingCharIndex
  let currentCharCount = 0
  const renderedSentences = sentenceMatches.map((sentence, idx) => {
    const start = currentCharCount
    currentCharCount += sentence.length
    const end = currentCharCount

    const isActive = speakingCharIndex >= start && speakingCharIndex < end
    const isPast = speakingCharIndex >= end

    let colorClass = "text-muted-foreground/50 transition-colors duration-300"
    if (isActive) {
      colorClass = "text-foreground font-semibold transition-colors duration-300"
    } else if (isPast) {
      colorClass = "text-foreground font-medium transition-colors duration-300"
    }

    return (
      <span key={idx} className={colorClass}>
        {sentence}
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
