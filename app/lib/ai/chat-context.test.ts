import { describe, expect, it, vi, beforeEach } from "vitest"
import {
  buildTocSections,
  compileSectionText,
  routeQueryToPages,
  gatherChatContext,
  executeSearchRetrieval,
  findEnclosingSection,
  type TocSection,
} from "./chat-context"
import type { ResolvedOutlineItem } from "~/types/engine"

// Mock the Gemini client and IndexedDB calls
vi.mock("./gemini-client", () => ({
  fetchGeminiEmbedding: vi.fn().mockResolvedValue([0.1, 0.2, 0.3]),
  fetchGeminiEmbeddingsBatch: vi.fn().mockResolvedValue([[0.1, 0.2, 0.3], [0.4, 0.5, 0.6]]),
}))

vi.mock("~/lib/db", () => ({
  db: {
    tocEmbeddings: {
      where: vi.fn().mockReturnValue({
        equals: vi.fn().mockReturnValue({
          toArray: vi.fn().mockResolvedValue([]),
          delete: vi.fn().mockResolvedValue(true),
        }),
      }),
      bulkAdd: vi.fn().mockResolvedValue(true),
    },
  },
}))

describe("chat-context", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const mockOutline: ResolvedOutlineItem[] = [
    {
      title: "Chapter 1: Introduction",
      pageNumber: 1,
      items: [
        {
          title: "1.1 Goals",
          pageNumber: 3,
          items: [],
        },
      ],
    },
    {
      title: "Chapter 2: Memory Management",
      pageNumber: 10,
      items: [],
    },
    {
      title: "Chapter 3: Rendering Pipeline",
      pageNumber: 12,
      items: [],
    },
    {
      title: "Chapter 4: Sound Effects",
      pageNumber: 15,
      items: [],
    },
  ]

  describe("buildTocSections", () => {
    it("handles null or empty outlines", () => {
      expect(buildTocSections(null, 20)).toEqual([])
      expect(buildTocSections([], 20)).toEqual([])
    })

    it("flattens and resolves page spans correctly", () => {
      const sections = buildTocSections(mockOutline, 20)

      expect(sections).toHaveLength(5)
      
      // Sorted by startPage
      expect(sections[0]).toEqual({
        index: 0,
        title: "Chapter 1: Introduction",
        startPage: 1,
        endPage: 2,
        parentTitle: undefined,
        subtopics: ["1.1 Goals"],
      })

      expect(sections[1]).toEqual({
        index: 1,
        title: "1.1 Goals",
        startPage: 3,
        endPage: 9,
        parentTitle: "Chapter 1: Introduction",
        subtopics: [],
      })

      expect(sections[2]).toEqual({
        index: 2,
        title: "Chapter 2: Memory Management",
        startPage: 10,
        endPage: 11,
        parentTitle: undefined,
        subtopics: [],
      })

      expect(sections[3]).toEqual({
        index: 3,
        title: "Chapter 3: Rendering Pipeline",
        startPage: 12,
        endPage: 14,
        parentTitle: undefined,
        subtopics: [],
      })

      expect(sections[4]).toEqual({
        index: 4,
        title: "Chapter 4: Sound Effects",
        startPage: 15,
        endPage: 20,
        parentTitle: undefined,
        subtopics: [],
      })
    })
  })

  describe("compileSectionText", () => {
    it("compiles sections into descriptive search strings", () => {
      const sec: TocSection = {
        index: 0,
        title: "Priority Inversion Control",
        startPage: 145,
        endPage: 178,
        parentTitle: "Renderer Scheduling",
        subtopics: ["Budget Preemption", "Emergency Rebalancing"],
      }

      const text = compileSectionText(sec)
      expect(text).toContain("Parent Topic: Renderer Scheduling")
      expect(text).toContain("Topic: Priority Inversion Control")
      expect(text).toContain("Pages: 145-178")
      expect(text).toContain("Subtopics: Budget Preemption, Emergency Rebalancing")
    })
  })

  describe("routeQueryToPages", () => {
    it("ranks sections and returns allowed pages", async () => {
      // Test keyword density route
      const allowedPages = await routeQueryToPages({
        text: "memory leak tracking",
        outline: mockOutline,
        pageCount: 20,
        documentFingerprint: null, // disables embedding to test keyword-only routing
      })

      // Query has "memory" which matches "Chapter 2: Memory Management" (pages 10-11)
      expect(allowedPages).toContain(10)
      expect(allowedPages).toContain(11)
      expect(allowedPages).not.toContain(12) // Chapter 3 page
      expect(allowedPages).not.toContain(15) // Chapter 4 page
    })
  })

  describe("buildTocSections edge cases", () => {
    it("handles duplicate start pages without creating inverted page ranges", () => {
      const duplicateOutline: ResolvedOutlineItem[] = [
        {
          title: "Topic 1",
          pageNumber: 5,
          items: [
            {
              title: "Subtopic 1a",
              pageNumber: 5,
              items: [],
            },
          ],
        },
        {
          title: "Topic 2",
          pageNumber: 10,
          items: [],
        },
      ]
      const sections = buildTocSections(duplicateOutline, 20)
      expect(sections).toHaveLength(3)
      expect(sections[0].startPage).toBe(5)
      expect(sections[0].endPage).toBe(9)
      expect(sections[1].startPage).toBe(5)
      expect(sections[1].endPage).toBe(9)
      expect(sections[2].startPage).toBe(10)
      expect(sections[2].endPage).toBe(20)
    })
  })

  describe("findEnclosingSection", () => {
    it("returns the closest section by start page matching currentPage", () => {
      const outline: ResolvedOutlineItem[] = [
        {
          title: "Chapter 1",
          pageNumber: 1,
          items: [
            {
              title: "Section 1.1",
              pageNumber: 3,
              items: [],
            },
            {
              title: "Section 1.2",
              pageNumber: 8,
              items: [],
            },
          ],
        },
      ]
      const match = findEnclosingSection(outline, 7, 20)
      expect(match).toEqual({ start: 3, end: 7 })
    })

    it("resolves depth correctly when sections start at the same page", () => {
      const outline: ResolvedOutlineItem[] = [
        {
          title: "Chapter 1",
          pageNumber: 5,
          items: [
            {
              title: "Section 1.1",
              pageNumber: 5,
              items: [],
            },
          ],
        },
        {
          title: "Chapter 2",
          pageNumber: 10,
          items: [],
        },
      ]
      const match = findEnclosingSection(outline, 7, 20)
      expect(match).toEqual({ start: 5, end: 9 })
    })
  })
})
