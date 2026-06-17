import type { PDFDocumentProxy } from "~/types/engine"

export async function renderPageToPng(
  pdfDocument: PDFDocumentProxy,
  pageNumber: number,
  width = 600
): Promise<string> {
  const page = await pdfDocument.getPage(pageNumber)
  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Could not create 2d canvas context")

  const unscaledViewport = page.getViewport({ scale: 1 })
  const scale = width / unscaledViewport.width
  const viewport = page.getViewport({ scale })

  canvas.width = viewport.width
  canvas.height = viewport.height

  await page.render({
    canvasContext: context,
    viewport: viewport,
  }).promise

  return canvas.toDataURL("image/png")
}
