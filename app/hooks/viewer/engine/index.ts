export { forceStratumRedraw, gotoPageLabel, takeStratumScreenshot } from "./actions"
export { syncDynamicViewerOptions, syncMockupModeOptions } from "./dynamic-options"
export { getPdfFingerprint, isPDFDocumentProxy, resolveDocumentOutline } from "./pdf-document"
export { redrawPdfHighlight, wrapPdfDocumentWithHighlight } from "./pdf-highlight"
export type { HighlightRequest } from "./pdf-highlight"
export type { PdfTextItem } from "./pdf-text-matching"
export { findMatchingTextItems, findMatchingTextGroups } from "./pdf-text-matching"
export {
  DEFAULT_VIEWER_OPTIONS,
  type PDFDocumentProxy,
  type PDFOutlineItem,
  type PDFPageProxy,
  type PDFPageRenderParameters,
  type PDFPageRenderTask,
  type PDFPageViewport,
  type PDFPageViewportOptions,
  type RecordingStatus,
  type ResolvedOutlineItem,
  type StratumAppInstance,
  type StratumEngine,
  type StratumPage,
  type StratumViewer,
  type ViewerOptions,
} from "./types"
export { useStratumKeyboardShortcuts } from "./use-stratum-keyboard-shortcuts"
export { useViewerFileData } from "./use-viewer-file-data"
