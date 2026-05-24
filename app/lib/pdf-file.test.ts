import { describe, expect, it } from "vitest"
import { getFirstPdfFile, isPdfFile } from "./pdf-file"
import { makeFileList } from "~/test/helpers"

describe("PDF file selection", () => {
  it("accepts files with a PDF MIME type or extension", () => {
    const typedPdf = new File(["typed"], "document", {
      type: "application/pdf",
    })
    const namedPdf = new File(["named"], "DOCUMENT.PDF", {
      type: "application/octet-stream",
    })
    const textFile = new File(["text"], "document.txt", {
      type: "text/plain",
    })

    expect(isPdfFile(typedPdf)).toBe(true)
    expect(isPdfFile(namedPdf)).toBe(true)
    expect(isPdfFile(textFile)).toBe(false)
  })

  it("returns only the first file when it is a PDF", () => {
    const firstPdf = new File(["first"], "first.pdf", {
      type: "application/pdf",
    })
    const secondPdf = new File(["second"], "second.pdf", {
      type: "application/pdf",
    })
    const textFile = new File(["text"], "document.txt", {
      type: "text/plain",
    })

    expect(getFirstPdfFile(makeFileList([firstPdf, secondPdf]))).toBe(firstPdf)
    expect(getFirstPdfFile(makeFileList([textFile, secondPdf]))).toBeNull()
    expect(getFirstPdfFile(null)).toBeNull()
  })
})
