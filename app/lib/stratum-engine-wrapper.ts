import "./stratum-globals"
import "./stratum-engine-legacy.css"
import "./stratum-engine-legacy.js"

// Retrieve the initialized variables from window (which are the proxied versions)
export const STRATUM =
  typeof window === "undefined" ? null : (window as any).STRATUM
export const THREE =
  typeof window === "undefined" ? null : (window as any).THREE
export const pdfjsLib =
  typeof window === "undefined" ? null : (window as any).pdfjsLib

import pdfjsWorker from "pdfjs-dist/build/pdf.worker?url"

export { pdfjsWorker }
