import { describe, expect, it, vi } from "vitest"
import {
  isPdfOutlineItemArray,
  resolvePdfOutline,
  sanitizeTitle,
  type PDFDocumentOutlineSource,
  type PDFOutlineItem,
} from "./pdf-outline"

describe("PDF outline resolution", () => {
  it("resolves named and direct destinations into one-based page numbers", async () => {
    const chapterRef = { num: 12, gen: 0 }
    const sectionRef = { num: 26, gen: 0 }
    const appendixRef = { num: 9, gen: 0 }
    const pdfDocument: PDFDocumentOutlineSource = {
      getDestination: vi.fn((name: string) =>
        Promise.resolve(name === "chapter" ? [chapterRef] : null)
      ),
      getPageIndex: vi.fn((ref: unknown) => {
        if (ref === chapterRef) return Promise.resolve(2)
        if (ref === sectionRef) return Promise.resolve(7)
        if (ref === appendixRef) return Promise.resolve(9)
        return Promise.resolve(-1)
      }),
    }
    const outline: PDFOutlineItem[] = [
      {
        title: "Chapter",
        dest: "chapter",
        items: [
          {
            title: "Section",
            dest: [sectionRef],
            items: [],
          },
          {
            title: "Appendix",
            dest: [appendixRef], // Raw numbers are handled directly by resolveDestinationPageNumber as pageIndex
            items: [],
          },
        ],
      },
    ]

    await expect(resolvePdfOutline(pdfDocument, outline)).resolves.toEqual([
      {
        title: "Chapter",
        pageNumber: 3,
        items: [
          { title: "Section", pageNumber: 8, items: [] },
          { title: "Appendix", pageNumber: 10, items: [] },
        ],
      },
    ])
  })

  it("recognizes outline-like arrays before resolving them", () => {
    expect(
      isPdfOutlineItemArray([
        {
          title: "Chapter",
          dest: null,
          items: [],
        },
      ])
    ).toBe(true)
    expect(isPdfOutlineItemArray([{ title: "Broken", items: [] }])).toBe(false)
    expect(
      isPdfOutlineItemArray([{ title: "Broken", dest: 4, items: [] }])
    ).toBe(false)
  })

  describe("sanitizeTitle", () => {
    it("removes null bytes, newlines, control characters, and trims whitespace", () => {
      expect(sanitizeTitle("Chapter 1\u0000")).toBe("Chapter 1")
      expect(sanitizeTitle("Section\r\nName")).toBe("Section Name")
      expect(sanitizeTitle("  Trim me  ")).toBe("Trim me")
      expect(sanitizeTitle("Clean Title")).toBe("Clean Title")
      expect(sanitizeTitle(null)).toBe("Untitled")
      expect(sanitizeTitle(undefined)).toBe("Untitled")
      expect(sanitizeTitle("")).toBe("Untitled")
      expect(sanitizeTitle("   ")).toBe("Untitled")
    })
  })
})
