
export interface PdfTextItem {
  str?: string
  width?: number
  height?: number
  transform: number[]
}

export interface PdfViewportWithConversion {
  convertToViewportPoint: (x: number, y: number) => [number, number]
  width: number
  height: number
}

export interface AddMatchRangeParams {
  startIdx: number
  endIdx: number
  indexMap: number[]
  itemRanges: { start: number; end: number; item: PdfTextItem }[]
  matches: PdfTextItem[][]
}

export interface TryExactAndFuzzyMatchParams {
  normalizedFullText: string
  normalizedQuery: string
  indexMap: number[]
  itemRanges: { start: number; end: number; item: PdfTextItem }[]
  matches: PdfTextItem[][]
}

export interface FindWindowMatchesInTextParams {
  windowQuery: string
  normalizedFullText: string
  indexMap: number[]
  itemRanges: { start: number; end: number; item: PdfTextItem }[]
  queryStart: number
  queryEnd: number
  matchedWords: boolean[]
  rawMatches: RawMatch[]
}

export interface RawMatch {
  start: number
  end: number
  item: PdfTextItem
  localStart: number
  localEnd: number
  queryStart: number
  queryEnd: number
}

export const GREEK_MAP: Record<string, string> = {
  "θ": "theta",
  "α": "alpha",
  "β": "beta",
  "γ": "gamma",
  "δ": "delta",
  "Δ": "delta",
  "ε": "epsilon",
  "λ": "lambda",
  "μ": "mu",
  "π": "pi",
  "ρ": "rho",
  "σ": "sigma",
  "τ": "tau",
  "φ": "phi",
  "ω": "omega",
  "Ω": "omega",
}

export const LATEX_MAP: Record<string, string> = {
  "\\theta": "theta",
  "\\alpha": "alpha",
  "\\beta": "beta",
  "\\gamma": "gamma",
  "\\delta": "delta",
  "\\Delta": "delta",
  "\\epsilon": "epsilon",
  "\\lambda": "lambda",
  "\\mu": "mu",
  "\\pi": "pi",
  "\\rho": "rho",
  "\\sigma": "sigma",
  "\\tau": "tau",
  "\\phi": "phi",
  "\\omega": "omega",
  "\\Omega": "omega",
  "\\sin": "sin",
  "\\cos": "cos",
  "\\tan": "tan",
}

export const STOP_WORDS = new Set([
  "the", "and", "for", "are", "but", "not", "you", "all", "any", "can",
  "her", "his", "our", "out", "she", "who", "its", "use", "has", "had",
  "was", "him", "one", "two", "six", "ten", "any", "that", "this",
  "with", "from", "they", "been", "have", "were", "what", "into", "some",
  "your", "them", "then", "than", "their", "there", "about", "which",
  "would", "these", "other", "after", "under", "again", "above", "below",
  "on", "in", "at", "to", "by", "of", "or", "an", "as", "if", "is",
  "it", "so", "up", "do", "go", "me", "my", "no", "us", "we", "am",
  "be", "he", "oh", "ok"
])

export function resolveSpecialCommand(
  text: string,
  pos: number
): { command: string; replacement: string } | null {
  if (text[pos] === "\\") {
    for (const [cmd, repl] of Object.entries(LATEX_MAP)) {
      if (text.startsWith(cmd, pos)) {
        return { command: cmd, replacement: repl }
      }
    }
    const cmdMatch = /^\\([a-zA-Z]+)/.exec(text.slice(pos))
    if (cmdMatch) {
      return { command: cmdMatch[0], replacement: "" }
    }
  }

  const char = text[pos]
  if (GREEK_MAP[char]) {
    return { command: char, replacement: GREEK_MAP[char] }
  }
  return null
}

export function buildNormalizedText(text: string) {
  let normalized = ""
  const indexMap: number[] = []

  let i = 0
  while (i < text.length) {
    const special = resolveSpecialCommand(text, i)

    if (special) {
      const origIndex = i
      const cleanRepl = special.replacement.toLowerCase().replaceAll(/[^a-z0-9]/g, "")
      for (const char of cleanRepl) {
        normalized += char
        indexMap.push(origIndex)
      }
      i += special.command.length
    } else {
      const char = text[i]
      const lowerChar = char.toLowerCase()
      if (/[a-z0-9]/.test(lowerChar)) {
        normalized += lowerChar
        indexMap.push(i)
      }
      i++
    }
  }

  return { normalized, indexMap }
}

export function buildItemRanges(items: PdfTextItem[]): { fullText: string; itemRanges: { start: number; end: number; item: PdfTextItem }[] } {
  let fullText = ""
  const itemRanges: { start: number; end: number; item: PdfTextItem }[] = []
  for (const item of items) {
    const text = item.str ?? ""
    const start = fullText.length
    fullText += text
    itemRanges.push({ start, end: fullText.length, item })
  }
  return { fullText, itemRanges }
}

export function addMatchRange({ startIdx, endIdx, indexMap, itemRanges, matches }: AddMatchRangeParams) {
  if (startIdx >= indexMap.length || endIdx - 1 >= indexMap.length) return
  const origStart = indexMap[startIdx]
  const origEnd = indexMap[endIdx - 1] + 1
  const group: PdfTextItem[] = []
  for (const range of itemRanges) {
    if (range.end > origStart && range.start < origEnd) {
      const localStart = Math.max(0, origStart - range.start)
      const localEnd = Math.min(range.end - range.start, origEnd - range.start)
      group.push({ ...range.item, matchStart: localStart, matchEnd: localEnd } as any)
    }
  }
  if (group.length > 0) matches.push(group)
}

export function tryExactAndFuzzyMatch({ normalizedFullText, normalizedQuery, indexMap, itemRanges, matches }: TryExactAndFuzzyMatchParams) {
  let matchIdx = normalizedFullText.indexOf(normalizedQuery)
  while (matchIdx !== -1) {
    addMatchRange({ startIdx: matchIdx, endIdx: matchIdx + normalizedQuery.length, indexMap, itemRanges, matches })
    matchIdx = normalizedFullText.indexOf(normalizedQuery, matchIdx + 1)
  }

  if (matches.length === 0 && normalizedQuery.length >= 6 && normalizedQuery.length <= 60) {
    const fuzzy = findFuzzyMatch(normalizedFullText, normalizedQuery, 0.75)
    if (fuzzy) {
      console.debug(`[pdf-highlight] Fuzzy match found:`, fuzzy)
      addMatchRange({ startIdx: fuzzy.start, endIdx: fuzzy.end, indexMap, itemRanges, matches })
    }
  }
}

export function hasAnyUnmatched(start: number, count: number, matchedWords: boolean[]): boolean {
  for (let j = start; j < start + count; j++) {
    if (!matchedWords[j]) return true
  }
  return false
}

export function hasOnlyStopWords(start: number, count: number, words: string[]): boolean {
  for (let j = start; j < start + count; j++) {
    if (!STOP_WORDS.has(words[j])) return false
  }
  return true
}

export function findWindowMatchesInText({ windowQuery, normalizedFullText, indexMap, itemRanges, queryStart, queryEnd, matchedWords, rawMatches }: FindWindowMatchesInTextParams) {
  let winIdx = normalizedFullText.indexOf(windowQuery)
  while (winIdx !== -1) {
    if (winIdx < indexMap.length && winIdx + windowQuery.length - 1 < indexMap.length) {
      const origStart = indexMap[winIdx]
      const origEnd = indexMap[winIdx + windowQuery.length - 1] + 1
      for (const range of itemRanges) {
        if (range.end > origStart && range.start < origEnd) {
          rawMatches.push({
            start: origStart, end: origEnd, item: range.item,
            localStart: Math.max(0, origStart - range.start),
            localEnd: Math.min(range.end - range.start, origEnd - range.start),
            queryStart, queryEnd,
          })
        }
      }
      for (let j = queryStart; j < queryEnd; j++) matchedWords[j] = true
    }
    winIdx = normalizedFullText.indexOf(windowQuery, winIdx + 1)
  }
}

export function collectSlidingWindowMatches(
  allWords: string[],
  normalizedFullText: string,
  indexMap: number[],
  itemRanges: { start: number; end: number; item: PdfTextItem }[]
): RawMatch[] {
  const N = allWords.length
  const matchedWords = new Array(N).fill(false)
  const maxWin = Math.min(N, 8)
  const rawMatches: RawMatch[] = []

  for (let K = maxWin; K >= 2; K--) {
    for (let i = 0; i <= N - K; i++) {
      if (!hasAnyUnmatched(i, K, matchedWords)) continue
      if (hasOnlyStopWords(i, K, allWords)) continue

      const windowQuery = allWords.slice(i, i + K).join("")
      if (windowQuery.length >= 6) {
        findWindowMatchesInText({ windowQuery, normalizedFullText, indexMap, itemRanges, queryStart: i, queryEnd: i + K, matchedWords, rawMatches })
      }
    }
  }
  return rawMatches
}

function scoreCluster(cluster: RawMatch[]): number {
  const matchedWordIndices = new Set<number>()
  for (const match of cluster) {
    for (let w = match.queryStart; w < match.queryEnd; w++) matchedWordIndices.add(w)
  }
  return matchedWordIndices.size
}

function mergeClusterItems(cluster: RawMatch[]): PdfTextItem[] {
  const result: PdfTextItem[] = []
  for (const match of cluster) {
    const existingIdx = result.findIndex(item => (item as any).__origItem === match.item)
    if (existingIdx === -1) {
      result.push({ ...match.item, matchStart: match.localStart, matchEnd: match.localEnd, __origItem: match.item } as any)
    } else {
      const existingItem = result[existingIdx] as any
      existingItem.matchStart = Math.min(existingItem.matchStart, match.localStart)
      existingItem.matchEnd = Math.max(existingItem.matchEnd, match.localEnd)
    }
  }
  return result
}

export function clusterMatches(rawMatches: RawMatch[]): PdfTextItem[][] {
  if (rawMatches.length === 0) return []
  rawMatches.sort((a, b) => a.start - b.start)

  const clusters: RawMatch[][] = []
  let currentCluster: RawMatch[] = []
  for (const match of rawMatches) {
    if (currentCluster.length === 0) {
      currentCluster.push(match)
    } else {
      const lastMatch = currentCluster[currentCluster.length - 1]
      if (match.start - lastMatch.end < 200) {
        currentCluster.push(match)
      } else {
        clusters.push(currentCluster)
        currentCluster = [match]
      }
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster)

  let bestCluster = clusters[0]
  let maxScore = 0
  for (const cluster of clusters) {
    const score = scoreCluster(cluster)
    if (score > maxScore) {
      maxScore = score
      bestCluster = cluster
    }
  }

  const fallbackGroup = mergeClusterItems(bestCluster)
  return fallbackGroup.length > 0 ? [fallbackGroup] : []
}

export function findMatchingTextSubItem(items: PdfTextItem[], query: string): PdfTextItem[][] {
  const cleanQuery = query.trim()
  const { normalized: normalizedQuery } = buildNormalizedText(cleanQuery)

  if (normalizedQuery.length < 2 || (normalizedQuery.length < 4 && STOP_WORDS.has(normalizedQuery))) {
    return []
  }

  const { fullText, itemRanges } = buildItemRanges(items)
  const { normalized: normalizedFullText, indexMap } = buildNormalizedText(fullText)
  const matches: PdfTextItem[][] = []

  tryExactAndFuzzyMatch({ normalizedFullText, normalizedQuery, indexMap, itemRanges, matches })

  if (matches.length === 0) {
    const allWords = cleanQuery
      .replaceAll(/[${}_^\\#`[\]]/g, " ")
      .split(/\s+/)
      .map(w => w.replaceAll(/[^a-z0-9]/gi, "").toLowerCase())
      .filter(Boolean)

    if (allWords.length >= 2) {
      const rawMatches = collectSlidingWindowMatches(allWords, normalizedFullText, indexMap, itemRanges)
      const clustered = clusterMatches(rawMatches)
      matches.push(...clustered)
    }
  }

  return matches
}

export function hasSufficientOverlap(
  windowText: string,
  queryChars: Set<string>,
  winLen: number,
  threshold: number
): boolean {
  let overlap = 0
  for (let j = 0; j < winLen; j++) {
    if (queryChars.has(windowText[j])) {
      overlap++
    }
  }
  return overlap / winLen >= threshold - 0.15
}

export function findFuzzyMatch(
  text: string,
  query: string,
  threshold = 0.75
): { start: number; end: number; score: number } | null {
  if (query.length === 0 || text.length < query.length) return null
  if (query.length > 60) return null

  const queryChars = new Set(query)
  let bestScore = 0
  let bestStart = -1
  let bestEnd = -1

  const queryLen = query.length
  for (let lenOffset = -2; lenOffset <= 2; lenOffset++) {
    const winLen = queryLen + lenOffset
    if (winLen < 4 || winLen > text.length) continue

    for (let i = 0; i <= text.length - winLen; i++) {
      const windowText = text.slice(i, i + winLen)

      if (!hasSufficientOverlap(windowText, queryChars, winLen, threshold)) continue

      const dist = levenshteinDistance(windowText, query)
      const score = 1 - dist / Math.max(winLen, queryLen)
      if (score >= threshold && score > bestScore) {
        bestScore = score
        bestStart = i
        bestEnd = i + winLen
      }
    }
  }

  if (bestScore >= threshold) {
    return { start: bestStart, end: bestEnd, score: bestScore }
  }
  return null
}

export function levenshteinDistance(a: string, b: string): number {
  const dp: number[][] = []
  for (let i = 0; i <= a.length; i++) {
    dp.push([i])
  }
  for (let j = 1; j <= b.length; j++) {
    dp[0].push(j)
  }
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
    }
  }
  return dp[a.length][b.length]
}

export function getViewportRect(
  item: PdfTextItem & { matchStart?: number; matchEnd?: number },
  viewport: PdfViewportWithConversion
) {
  const transform = item.transform
  let x = transform[4]
  const y = transform[5]
  const height =
    item.height ?? (Math.abs(transform[3]) || Math.abs(transform[0]) || 12)
  let width: number
  if (typeof item.width === "number" && item.width > 0) {
    width = item.width
  } else if (item.str) {
    width = item.str.length * height * 0.5
  } else {
    width = 10
  }

  if (item.str && typeof item.matchStart === "number" && typeof item.matchEnd === "number") {
    const L = item.str.length
    if (L > 0) {
      const startOffset = (item.matchStart / L) * width
      const subWidth = ((item.matchEnd - item.matchStart) / L) * width
      x = x + startOffset
      width = subWidth
    }
  }

  const [left, bottom] = viewport.convertToViewportPoint(x, y)
  const [right, top] = viewport.convertToViewportPoint(x + width, y + height)

  return {
    x: Math.min(left, right),
    y: Math.min(top, bottom),
    width: Math.abs(right - left),
    height: Math.abs(bottom - top),
  }
}

export function findMatchingTextItems(items: PdfTextItem[], query: string): PdfTextItem[] {
  const groups = findMatchingTextGroups(items, query)
  const flat: PdfTextItem[] = []
  for (const group of groups) {
    for (const item of group) {
      if (!flat.includes(item)) {
        flat.push(item)
      }
    }
  }
  return flat
}

export function findMatchingTextGroups(items: PdfTextItem[], query: string): PdfTextItem[][] {
  const subQueries = query.split(";").map(q => q.trim()).filter(Boolean)
  const primaryGroup: PdfTextItem[] = []

  for (const subQuery of subQueries) {
    const subMatches = findMatchingTextSubItem(items, subQuery)
    if (subMatches.length > 0) {
      for (const item of subMatches[0]) {
        if (!primaryGroup.includes(item)) {
          primaryGroup.push(item)
        }
      }
    }
  }

  const result: PdfTextItem[][] = []
  if (primaryGroup.length > 0) {
    result.push(primaryGroup)
  }
  return result
}
