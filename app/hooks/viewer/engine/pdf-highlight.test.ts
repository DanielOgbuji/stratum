import { describe, expect, it } from "vitest"
import { findMatchingTextItems } from "./pdf-highlight"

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
    // cleanWords: ["gravity", "vector", "component", "extra", "words"] (after filtering stop words like "the", "has")
    // Sliding window of 3: ["gravity", "vector", "component"] -> matches!
    const matched = findMatchingTextItems(mockItems, "The gravity vector component has extra words")
    expect(matched).toHaveLength(3) // "gravity ", "vector ", "component "
  })

  it("filters out queries that are too short or only stop words", () => {
    const matched = findMatchingTextItems(mockItems, "the by")
    expect(matched).toHaveLength(0)
  })

  it("handles multiple highlights separated by semicolon", () => {
    const matched = findMatchingTextItems(mockItems, "gravity vector; given by")
    expect(matched).toHaveLength(4) // "gravity ", "vector ", "given ", "by "
  })
})
