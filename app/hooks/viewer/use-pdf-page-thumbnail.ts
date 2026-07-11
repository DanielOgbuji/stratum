import * as React from "react"
import type {
  PDFDocumentProxy,
  PDFPageProxy,
  PDFPageRenderTask,
} from "~/hooks/use-stratum-viewer"

function cancelRenderTask(
  renderTaskRef: React.RefObject<PDFPageRenderTask | null>
) {
  if (renderTaskRef.current) {
    try {
      renderTaskRef.current.cancel()
    } catch (e) {
      if (process.env.NODE_ENV === "development") {
        console.debug("Render task cancellation:", e)
      }
    }
    renderTaskRef.current = null
  }
}

export function usePDFPageThumbnail(
  pdfDocument: PDFDocumentProxy | null,
  pageNumber: number
) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState(false)
  const [isVisible, setIsVisible] = React.useState(false)
  const renderTaskRef = React.useRef<PDFPageRenderTask | null>(null)

  /* eslint-disable react-hooks/set-state-in-effect -- IntersectionObserver setup; not derived state */
  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    if (typeof IntersectionObserver === "undefined") {
      setIsVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry?.isIntersecting) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: "100px" }
    )

    observer.observe(canvas)
    return () => {
      observer.disconnect()
    }
  }, [])
  /* eslint-enable react-hooks/set-state-in-effect */

  /* eslint-disable react-hooks/set-state-in-effect -- async PDF page render with cleanup; not derived state */
  React.useEffect(() => {
    if (!pdfDocument || !isVisible) {
      if (!pdfDocument) {
        setLoading(false)
      }
      return
    }

    let active = true
    setLoading(true)
    setError(false)

    pdfDocument.getPage(pageNumber).then(
      (page: PDFPageProxy) => {
        if (!active) return
        const canvas = canvasRef.current
        if (!canvas) return

        const context = canvas.getContext("2d")
        if (!context) {
          setError(true)
          setLoading(false)
          return
        }

        const unscaledViewport = page.getViewport({ scale: 1 })
        const dpr = window.devicePixelRatio || 1
        const scale = (120 * dpr) / unscaledViewport.width
        const viewport = page.getViewport({ scale })

        canvas.width = viewport.width
        canvas.height = viewport.height

        // Cancel previous render task if any
        cancelRenderTask(renderTaskRef)

        const renderTask = page.render({
          canvasContext: context,
          viewport: viewport,
        })
        renderTaskRef.current = renderTask

        renderTask.promise.then(
          () => {
            if (active) {
              setLoading(false)
            }
          },
          (err: Error) => {
            if (active && err.name !== "RenderingCancelledException") {
              console.error("Error rendering thumbnail page:", pageNumber, err)
              setError(true)
              setLoading(false)
            }
          }
        )
      },
      (err: Error) => {
        if (active) {
          console.error("Error getting page:", pageNumber, err)
          setError(true)
          setLoading(false)
        }
      }
    )

    return () => {
      active = false
      cancelRenderTask(renderTaskRef)
    }
  }, [pdfDocument, pageNumber, isVisible])
  /* eslint-enable react-hooks/set-state-in-effect */

  return { canvasRef, loading, error }
}

export async function renderPageToPng(
  pdfDocument: PDFDocumentProxy,
  pageNumber: number
): Promise<string> {
  const page = await pdfDocument.getPage(pageNumber)
  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Could not create 2d canvas context")

  const unscaledViewport = page.getViewport({ scale: 1 })
  const scale = 600 / unscaledViewport.width
  const viewport = page.getViewport({ scale })

  canvas.width = viewport.width
  canvas.height = viewport.height

  await page.render({
    canvasContext: context,
    viewport: viewport,
  }).promise

  return canvas.toDataURL("image/png")
}
