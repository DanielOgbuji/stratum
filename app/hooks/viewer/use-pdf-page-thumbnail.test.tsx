import { render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type {
  PDFDocumentProxy,
  PDFPageProxy,
  PDFPageRenderTask,
} from "~/hooks/use-stratum-viewer"
import { usePDFPageThumbnail } from "./use-pdf-page-thumbnail"

describe("usePDFPageThumbnail", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("renders the requested page into a 120px-wide thumbnail canvas", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      {} as CanvasRenderingContext2D
    )
    const page = createPdfPage()
    const pdfDocument = createPdfDocument({ getPage: vi.fn(() => Promise.resolve(page)) })

    render(<Thumbnail pdfDocument={pdfDocument} pageNumber={3} />)

    await waitFor(() => expect(screen.getByText("ready")).toBeInTheDocument())

    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- cast needed for .width/.height
    const canvas = screen.getByTestId("thumbnail") as HTMLCanvasElement
    expect(pdfDocument.getPage).toHaveBeenCalledWith(3)
    expect(page.render).toHaveBeenCalledOnce()
    expect(canvas.width).toBe(120)
    expect(canvas.height).toBe(180)
  })

  it("cancels an in-flight render when the page changes", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      {} as CanvasRenderingContext2D
    )
    const firstRender = createDeferredRenderTask()
    const firstPage = createPdfPage(firstRender)
    const secondPage = createPdfPage()
    const pdfDocument = createPdfDocument({
      getPage: vi
        .fn()
        .mockResolvedValueOnce(firstPage)
        .mockResolvedValueOnce(secondPage),
    })

    const { rerender } = render(
      <Thumbnail pdfDocument={pdfDocument} pageNumber={1} />
    )

    await waitFor(() => expect(firstPage.render).toHaveBeenCalledOnce())

    rerender(<Thumbnail pdfDocument={pdfDocument} pageNumber={2} />)

    await waitFor(() => expect(firstRender.cancel).toHaveBeenCalledOnce())
  })
})

function Thumbnail({
  pdfDocument,
  pageNumber,
}: {
  pdfDocument: PDFDocumentProxy
  pageNumber: number
}) {
  const { canvasRef, loading, error } = usePDFPageThumbnail(
    pdfDocument,
    pageNumber
  )

  let status = "ready"
  if (error) status = "error"
  else if (loading) status = "loading"

  return (
    <>
      <canvas ref={canvasRef} data-testid="thumbnail" />
      <span>{status}</span>
    </>
  )
}

function createPdfDocument({
  getPage,
}: {
  getPage: PDFDocumentProxy["getPage"]
}): PDFDocumentProxy {
  return {
    getOutline: vi.fn(() => Promise.resolve(null)),
    getDestination: vi.fn(() => Promise.resolve(null)),
    getPageIndex: vi.fn(() => Promise.resolve(-1)),
    getPage,
    numPages: 10,
  }
}

function createPdfPage(renderTask = createResolvedRenderTask()): PDFPageProxy {
  return {
    getViewport: vi.fn(({ scale }) => ({
      width: 200 * scale,
      height: 300 * scale,
      scale,
      rotation: 0,
    })),
    render: vi.fn(() => renderTask),
    getTextContent: vi.fn(() => Promise.resolve({ items: [] })),
  }
}

function createResolvedRenderTask(): PDFPageRenderTask {
  return {
    promise: Promise.resolve(),
    cancel: vi.fn(),
  }
}

function createDeferredRenderTask(): PDFPageRenderTask {
  let resolve!: () => void

  return {
    promise: new Promise<void>((done) => {
      resolve = done
    }),
    cancel: vi.fn(() => resolve()),
  }
}
