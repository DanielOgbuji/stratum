import { describe, expect, it, vi } from "vitest"
import {
  isPdfOutlineItemArray,
  resolvePdfOutline,
  type PDFDocumentOutlineSource,
  type PDFOutlineItem,
} from "./pdf-outline"

describe("PDF outline resolution", () => {
  it("resolves named and direct destinations into one-based page numbers", async () => {
    const chapterRef = { num: 12, gen: 0 }
    const sectionRef = { num: 26, gen: 0 }
    const pdfDocument: PDFDocumentOutlineSource = {
      getDestination: vi.fn(async (name: string) =>
        name === "chapter" ? [chapterRef] : null
      ),
      getPageIndex: vi.fn(async (ref: unknown) =>
        ref === chapterRef ? 2 : ref === sectionRef ? 7 : -1
      ),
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
            dest: [9],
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
})
