import type { PDFDocumentProxy } from "~/hooks/viewer/engine/types"

export async function getPageText(
  pdfDocument: PDFDocumentProxy,
  pageNum: number
): Promise<string> {
  const page = await pdfDocument.getPage(pageNum)
  const textContent = await page.getTextContent()
  return textContent.items
    .map((item) => {
      const textItem = item as { str?: string }
      return textItem.str || ""
    })
    .join(" ")
    .trim()
}
