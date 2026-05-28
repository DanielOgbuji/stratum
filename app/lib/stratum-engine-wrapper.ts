import "./stratum-globals";
import "./stratum-engine-legacy.css";
import "./stratum-engine-legacy.js";

// Retrieve the initialized variables from window (which are the proxied versions)
export const STRATUM = typeof window !== "undefined" ? (window as any).STRATUM : null;
export const THREE = typeof window !== "undefined" ? (window as any).THREE : null;
export const pdfjsLib = typeof window !== "undefined" ? (window as any).pdfjsLib : null;

// @ts-ignore
import pdfjsWorker from "pdfjs-dist/build/pdf.worker?url";

export { pdfjsWorker };
