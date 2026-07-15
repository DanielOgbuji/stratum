import { describe, expect, it } from "vitest"
import { findMatchingTextItems } from "./pdf-text-matching"

describe("findMatchingTextItems", () => {
  const mockItems = [
    { str: "The ", transform: [0, 0, 0, 0, 10, 20] },
    { str: "gravity ", transform: [0, 0, 0, 0, 30, 20] },
    { str: "vector ", transform: [0, 0, 0, 0, 60, 20] },
    { str: "component ", transform: [0, 0, 0, 0, 90, 20] },
    { str: "is ", transform: [0, 0, 0, 0, 120, 20] },
    { str: "given ", transform: [0, 0, 0, 0, 140, 20] },
    { str: "by ", transform: [0, 0, 0, 0, 170, 20] },
    { str: "w_x = w sin θ.", transform: [0, 0, 0, 0, 190, 20] },
  ]

  it("finds exact matches", () => {
    const matched = findMatchingTextItems(mockItems, "gravity vector component")
    expect(matched).toHaveLength(3) // "gravity ", "vector ", "component "
    expect(matched[0].str).toBe("gravity ")
  })

  it("normalizes and matches LaTeX formulas with unicode Greek characters in PDF", () => {
    // PDF text has "θ", query has "\theta" and "\sin"
    const matched = findMatchingTextItems(mockItems, "w \\sin \\theta")
    expect(matched).toHaveLength(1)
    expect(matched[0].str).toBe("w_x = w sin θ.")
  })

  it("falls back to sliding window matching for normal sentence with minor typo", () => {
    // Query has "The gravity component is simple", PDF has "The gravity vector component is given"
    // "gravity component is" or similar won't match, but sliding window can match "The gravity vector component"
    // Let's test query: "The gravity vector component has extra words"
    const matched = findMatchingTextItems(mockItems, "The gravity vector component has extra words")
    expect(matched).toHaveLength(4) // "The ", "gravity ", "vector ", "component "
  })

  it("filters out queries that are too short or only stop words", () => {
    const matched = findMatchingTextItems(mockItems, "the by")
    expect(matched).toHaveLength(0)
  })

  it("handles multiple highlights separated by semicolon", () => {
    const matched = findMatchingTextItems(mockItems, "gravity vector; given by")
    expect(matched).toHaveLength(4) // "gravity ", "vector ", "given ", "by "
  })

  it("handles long query performance without hanging when exact match fails", () => {
    // 1400+ character query
    const baseQuery = "In 1834, Faraday published the results of a series of experiments that led to an understanding of the electrical properties of matter. ".repeat(10)
    // 3000+ character page text
    const pageText = baseQuery + " some extra trailing text to ensure exact match fails"
    const items = [{ str: pageText, transform: [0, 0, 0, 0, 0, 0] }]

    const start = performance.now()
    const matched = findMatchingTextItems(items, baseQuery + " mismatch")
    const duration = performance.now() - start

    // If it falls back to Levenshtein fuzzy match on 1400 chars, it will hang/take seconds.
    // We expect it to skip fuzzy matching and return quickly (e.g. < 50ms).
    expect(duration).toBeLessThan(50)
    expect(matched).toHaveLength(1)
  })

  it("collects and highlights all matching words in sliding window fallback", () => {
    // Query has "gravity vector extra vector component"
    // "gravity vector" and "vector component" should both match and be highlighted
    const matched = findMatchingTextItems(mockItems, "gravity vector extra vector component")
    expect(matched).toHaveLength(3) // "gravity ", "vector ", "component "
    expect(matched.map(m => m.str?.trim())).toEqual(["gravity", "vector", "component"])
  })

  it("highlights both parts of a text split across two columns in sliding window fallback", () => {
    const splitItems = [
      { str: "In 1834, Faraday published the results of a series of experiments ", transform: [0,0,0,0,0,0] },
      { str: "some unrelated header or text in column 2 top ", transform: [0,0,0,0,0,0] },
      { str: "that led to an understanding of the electrical properties of matter.", transform: [0,0,0,0,0,0] },
    ]
    const query = "In 1834, Faraday published the results of a series of experiments that led to an understanding of the electrical properties of matter."

    const matched = findMatchingTextItems(splitItems, query)
    // Should match the first and third items, skipping the second
    expect(matched).toHaveLength(2)
    expect(matched[0].str).toContain("Faraday")
    expect(matched[1].str).toContain("electrical properties")
  })

  it("highlights very short segments across columns in sliding window fallback", () => {
    const splitItems = [
      { str: "In 1834, Faraday published the results of a series of experiments ", transform: [0,0,0,0,0,0] },
      { str: "some unrelated header or text in column 2 top ", transform: [0,0,0,0,0,0] },
      { str: "very short end.", transform: [0,0,0,0,0,0] },
    ]
    const query = "In 1834, Faraday published the results of a series of experiments very short end."

    const matched = findMatchingTextItems(splitItems, query)
    // Should match both first and third items, even though the third one is only 3 words long
    expect(matched).toHaveLength(2)
    expect(matched[0].str).toContain("Faraday")
    expect(matched[1].str).toContain("very short end")
  })

  it("populates matchStart and matchEnd for partial line matches", () => {
    const singleItem = [{ str: "The quick brown fox jumps over the lazy dog", transform: [0, 0, 0, 0, 10, 20] }]
    const matched = findMatchingTextItems(singleItem, "quick brown fox")
    expect(matched).toHaveLength(1)
    expect((matched[0] as unknown as { matchStart: number }).matchStart).toBe(4) // index of "quick" in "The quick..."
    expect((matched[0] as unknown as { matchEnd: number }).matchEnd).toBe(19) // index after "fox" in "The quick..."
  })

  it("only highlights the best matching cluster and ignores distant false positive matches", () => {
    const items = [
      { str: "This is some random unrelated text with quick brown fox. ", transform: [0,0,0,0,0,0] },
      { str: "A large block of other text that has nothing to do with the query. ", transform: [0,0,0,0,0,0] },
      { str: "Another large block of text. ", transform: [0,0,0,0,0,0] },
      { str: "The quick brown fox jumps over the lazy dog and this query is long enough to bypass fuzzy match.", transform: [0,0,0,0,0,0] },
    ]
    const query = "The quick brown fox jumps ovr the lazy dog and this query is long enough to bypass fuzzy match."

    // "quick brown fox" is in item 1 and item 4.
    // But item 4 has the full match.
    // With clustering, only item 4 should be highlighted.
    const matched = findMatchingTextItems(items, query)
    expect(matched).toHaveLength(1)
    expect(matched[0].str).toContain("jumps over")
  })
})
