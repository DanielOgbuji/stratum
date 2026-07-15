import { useCallback, useEffect, useRef } from "react"
import {
  redrawPdfHighlight,
  wrapPdfDocumentWithHighlight,
  type HighlightRequest,
} from "~/hooks/viewer/engine/pdf-highlight"
import { isPDFDocumentProxy } from "~/hooks/viewer/engine/pdf-document"
import type { StratumAppInstance } from "~/hooks/viewer/engine/types"

export function usePdfHighlight(highlight: HighlightRequest) {
  const highlightRef = useRef<HighlightRequest>(null)
  const highlightPageRef = useRef(0)
  const highlightTextRef = useRef("")
  const appRef = useRef<StratumAppInstance | null>(null)

  useEffect(() => {
    highlightRef.current = highlight
  }, [highlight])

  useEffect(() => {
    const page = highlight?.page ?? 0
    const text = highlight?.text ?? ""
    if (
      page !== 0 &&
      (page !== highlightPageRef.current || text !== highlightTextRef.current)
    ) {
      highlightPageRef.current = page
      highlightTextRef.current = text
      redrawPdfHighlight(appRef.current)
    } else if (page === 0 && highlightPageRef.current !== 0) {
      highlightPageRef.current = 0
      highlightTextRef.current = ""
      redrawPdfHighlight(appRef.current)
    }
  }, [highlight])

  const wrapActivePdfDocument = useCallback((instance: StratumAppInstance) => {
    const pdfDoc = instance.provider?.pdfDocument
    if (!pdfDoc || !isPDFDocumentProxy(pdfDoc)) {
      return null
    }

    const wrappedPdfDoc = wrapPdfDocumentWithHighlight(pdfDoc, highlightRef)
    instance.provider.pdfDocument = wrappedPdfDoc
    return wrappedPdfDoc
  }, [])

  return {
    highlightRef,
    appRef,
    wrapActivePdfDocument,
  }
}
