import React, { useMemo } from "react"
import { FormattedText } from "~/components/ui/formatted-text"

interface AudioHighlightTextProps {
  content: string
  speakingText: string | null
  speakingCharIndex: number | null
  className?: string
}

// Math-safe sentence splitter. Does not split inside $...$ or $$...$$ formulas.
function splitSentencesSafely(text: string): string[] {
  const sentences: string[] = []
  let current = ""
  let insideMathInline = false
  let insideMathBlock = false
  let i = 0

  while (i < text.length) {
    if (text.startsWith("$$", i)) {
      insideMathBlock = !insideMathBlock
      current += "$$"
      i += 2
      continue
    }
    if (text[i] === "$") {
      insideMathInline = !insideMathInline
      current += "$"
      i++
      continue
    }

    const char = text[i]
    current += char

    // Split on punctuation only outside of math blocks
    if (!insideMathBlock && !insideMathInline && /[.!?]/.test(char)) {
      const prev = i > 0 ? text[i - 1] : ""
      const next = text[i + 1]
      // Skip if this is a numbered list marker like "1. " or "2. "
      if (char === "." && prev && /\d/.test(prev) && (!next || /\s/.test(next))) {
        i++
        continue
      }
      if (!next || /\s/.test(next)) {
        i++
        while (i < text.length && /\s/.test(text[i])) {
          current += text[i]
          i++
        }
        sentences.push(current)
        current = ""
        continue
      }
    }
    i++
  }

  if (current.trim()) {
    sentences.push(current)
  }

  return sentences
}

function cleanSentenceText(text: string): string {
  return text
    .replace(/\$/g, "")
    .replace(/\\[a-zA-Z]+\{(.*?)\}/g, "$1")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[\{\}]/g, "")
    .replace(/_/g, " ")
    .replace(/[\*\#`\[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim()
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
    return cleanSentenceText(content)
  }, [content])

  const richSentences = useMemo(() => {
    if (!content) return []
    return splitSentencesSafely(content)
  }, [content])

  const cleanSentences = useMemo(() => {
    return richSentences.map((s) => cleanSentenceText(s))
  }, [richSentences])

  const activeIndex = useMemo(() => {
    if (!isCurrentSpeech || speakingCharIndex === null || cleanSentences.length === 0) return -1

    let currentCharCount = 0
    for (let i = 0; i < cleanSentences.length; i++) {
      const start = currentCharCount
      currentCharCount += cleanSentences[i].length
      
      // Account for the space separator between sentences in cleanSpeechText(content)
      if (i < cleanSentences.length - 1) {
        currentCharCount += 1
      }
      const end = currentCharCount

      if (speakingCharIndex >= start && speakingCharIndex < end) {
        return i
      }
    }

    if (speakingCharIndex >= currentCharCount && cleanSentences.length > 0) {
      return cleanSentences.length - 1
    }
    return -1
  }, [isCurrentSpeech, speakingCharIndex, cleanSentences])

  if (!isCurrentSpeech || richSentences.length === 0) {
    return <FormattedText content={content} className={className} />
  }

  const renderedSentences = richSentences.map((sentence, idx) => {
    const isActive = idx === activeIndex
    const isPast = idx < activeIndex

    let colorClass = "text-muted-foreground/45 font-normal transition-colors duration-300"
    if (isActive) {
      colorClass = "text-foreground font-semibold transition-colors duration-300"
    } else if (isPast) {
      colorClass = "text-muted-foreground/80 font-normal transition-colors duration-300"
    }

    return (
      <React.Fragment key={idx}>
        <span className={colorClass}>
          <FormattedText content={sentence.trim()} className="inline [&_p]:inline [&_div]:inline" />
        </span>
        {idx < richSentences.length - 1 && " "}
      </React.Fragment>
    )
  })

  return (
    <div className={`prose prose-sm dark:prose-invert max-w-none text-xs leading-relaxed ${className} audio-highlight-text`}>
      <style>{`
        .audio-highlight-text ol {
          list-style-type: none;
        }
        .audio-highlight-text ol li::before {
          counter-increment: speech-list-counter;
          content: counter(speech-list-counter) ". ";
        }
      `}</style>
      <div className="mb-2 last:mb-0 leading-normal" style={{ counterReset: "speech-list-counter" }}>
        {renderedSentences}
      </div>
    </div>
  )
})
