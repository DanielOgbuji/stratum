import React, { useMemo } from "react"
import { FormattedText } from "~/components/ui/formatted-text"

interface AudioHighlightTextProps {
  content: string
  speakingText: string | null
  speakingCharIndex: number | null
  className?: string
  onVisualizationClick?: (id: string) => void
}

// Math-safe sentence splitter. Does not split inside $...$ or $$...$$ formulas.
function splitSentencesSafely(text: string): string[] {
  const sentences: string[] = []
  let current = ""
  let insideMathInline = false
  let insideMathBlock = false
  let i = 0

  while (i < text.length) {
    const consumed = consumeMathDelimiter(text, i, current, { insideMathBlock, insideMathInline })
    if (consumed) {
      current = consumed.text
      insideMathBlock = consumed.insideMathBlock
      insideMathInline = consumed.insideMathInline
      i = consumed.pos
      continue
    }

    const char = text[i]
    current += char

    if (!insideMathBlock && !insideMathInline && /[.!?]/.test(char)) {
      const result = trySplitAtPunctuation(text, i, current)
      if (result) {
        sentences.push(result.sentence)
        current = ""
        i = result.nextPos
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

interface MathConsumeResult {
  text: string
  insideMathBlock: boolean
  insideMathInline: boolean
  pos: number
}

function consumeMathDelimiter(
  text: string,
  pos: number,
  current: string,
  opts: { insideMathBlock: boolean; insideMathInline: boolean }
): MathConsumeResult | null {
  const { insideMathBlock, insideMathInline } = opts
  if (text.startsWith("$$", pos)) {
    return {
      text: current + "$$",
      insideMathBlock: !insideMathBlock,
      insideMathInline,
      pos: pos + 2,
    }
  }
  if (text[pos] === "$") {
    return {
      text: current + "$",
      insideMathBlock,
      insideMathInline: !insideMathInline,
      pos: pos + 1,
    }
  }
  return null
}

function trySplitAtPunctuation(
  text: string,
  pos: number,
  current: string
): { sentence: string; nextPos: number } | null {
  const char = text[pos]
  const prev = pos > 0 ? text[pos - 1] : ""
  const next = text[pos + 1]

  if (char === "." && prev && /\d/.test(prev) && (!next || /\s/.test(next))) {
    return null
  }

  if (!next || /\s/.test(next)) {
    let nextPos = pos + 1
    while (nextPos < text.length && /\s/.test(text[nextPos])) {
      current += text[nextPos]
      nextPos++
    }
    return { sentence: current, nextPos }
  }

  return null
}

function cleanSentenceText(text: string): string {
  return text
    .replace(/\$/g, "")
    .replace(/\\[a-zA-Z]+\{(.*?)\}/g, "$1")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[{}]/g, "")
    .replace(/_/g, " ")
    .replace(/[*#`[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

export const AudioHighlightText = React.memo(function AudioHighlightText({
  content,
  speakingText,
  speakingCharIndex,
  className = "",
  onVisualizationClick,
}: Readonly<AudioHighlightTextProps>) {
  const isCurrentSpeech = speakingText === content && speakingCharIndex !== null

  const richSentences = useMemo(() => {
    if (!content) return []
    return splitSentencesSafely(content)
  }, [content])

  const cleanSentences = useMemo(() => {
    return richSentences.map((s) => cleanSentenceText(s))
  }, [richSentences])

  const activeIndex = useMemo(() => {
    if (!isCurrentSpeech || speakingCharIndex == null || cleanSentences.length === 0) return -1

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
    return <FormattedText content={content} className={className} onVisualizationClick={onVisualizationClick} />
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
      <React.Fragment key={sentence.trim().slice(0, 50)}>
        <span className={colorClass}>
          <FormattedText content={sentence.trim()} className="inline [&_p]:inline [&_div]:inline" onVisualizationClick={onVisualizationClick} />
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
