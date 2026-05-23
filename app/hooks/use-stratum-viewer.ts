import { useEffect, useRef, useState, useCallback } from "react";
import { db } from "~/lib/db";

// Declare global interfaces for the Stratum 3D Flipbook Viewer engine
export interface StratumPage {
  sheet: {
    sheetAngle: number;
    curveAngle: number;
    updateAngle: () => void;
  };
}

export interface StratumViewer {
  stage: {
    canvas: HTMLCanvasElement[];
    render: () => void;
    ground: {
      shadowMaterial: unknown;
      material: unknown;
      oldMaterial: unknown;
      hasTextureMaterial?: boolean;
    };
    renderer: {
      shadowMap: {
        type: number;
      };
    };
    spotLight: {
      shadow: {
        radius: number;
        bias: number;
        mapSize: { width: number; height: number };
        map: { dispose: () => void } | null;
        needsUpdate: boolean;
      };
      updateMatrix: () => void;
    };
  };
  bookWrapper: {
    children: unknown[];
  };
  camera: {
    position: { z: number };
  };
  getPageByNumber: (pageNumber: number) => StratumPage;
  refresh: () => void;
  setcolor3DCover: (color: string) => void;
  rightSheets: { setMatColor: (color: string) => void };
  leftSheets: { setMatColor: (color: string) => void };
  sheets: { matColor: unknown }[];
  flexibility: number;
  minZoom?: number;
  maxZoom?: number;
  updateCSSLayer: () => void;
}

export interface StratumAppInstance {
  currentPageNumber: number;
  pageCount: number;
  zoomValue: number;
  isReady: boolean;
  isRTL: boolean;
  viewer: StratumViewer;
  options: Record<string, unknown>;
  gotoPage: (page: number) => void;
  next: () => void;
  prev: () => void;
  start: () => void;
  end: () => void;
  zoom: (delta?: number) => void;
  resize: () => void;
  renderRequestStart: () => void;
  backGround: { css: (styles: Record<string, string | number>) => void };
  container: {
    removeClass: (cls: string) => { addClass: (cls: string) => void };
    toggleClass: (cls: string, state: boolean) => { toggleClass: (cls: string, state: boolean) => void };
  };
  getValidPage: (page: number) => number;
  provider: {
    pdfDocument: {
      fingerprints?: string[];
      fingerprint?: string;
    };
  };
}

export interface StratumEngine {
  defaults: Record<string, unknown>;
  Application: new (options: Record<string, unknown>) => StratumAppInstance;
  READ_DIRECTION: { LTR: string; RTL: string };
  FLIPBOOK_PAGE_MODE: { AUTO: string; SINGLE: string; DOUBLE: string };
  FLIPBOOK_SINGLE_PAGE_MODE: { BOOKLET: string; ZOOM: string };
  CONTROLS_POSITION: { TOP: string; BOTTOM: string; HIDDEN: string };
  REQUEST_STATUS: { ON: string; OFF: string };
  openFileOptions: Record<string, unknown>;
}

declare global {
  interface Window {
    STRATUM?: StratumEngine;
    jQuery?: unknown;
    THREE?: {
      Color: new (color: string | number) => unknown;
      PCFShadowMap: number;
    };
  }
}

export interface ViewerOptions {
  viewerType: string;
  backgroundColor: string;
  is3D: boolean | string;
  stackCount: number;
  flipbookHardPages: string;
  cover3DType: string;
  color3DCover: string;
  color3DSheets: string;
  zoomRatio: number;
  duration: number;
  flipbook3DTiltAngleUp: number;
  flipbook3DTiltAngleLeft: number;
  hasSpiral: boolean;
  calendarMode: boolean;
  spiralColor: string;
  pageMode: string;
  bookletMode: boolean;
  readDirection: string;
  flexibility: number;
  maxDPI: number;
  fakeZoom: number;
  progressiveZoom: boolean;
  maxTextureSize: number;
  backGroundSize: string;
  backGroundRepeat: { x: number; y: number };
  sceneR: { x: number; y: number };
  sceneP: { x: number; y: number };
  cameraZ: { x: number; y: number };
  page1: { x: number; y: number };
  page2: { x: number; y: number };
  page3: { x: number; y: number };
  pageSize: string;
  pageScale: string;
  enableDebugLog: boolean;
  mockupMode: boolean;
  texturePowerOfTwo: boolean;
  restrictOrbitControl: boolean;
  pageRotation: number;
}

export const DEFAULT_VIEWER_OPTIONS: ViewerOptions = {
  viewerType: "flipbook",
  backgroundColor: "#121212",
  is3D: true,
  stackCount: 6,
  flipbookHardPages: "none",
  cover3DType: "none",
  color3DCover: "#aaaaaa",
  color3DSheets: "#ffffff",
  zoomRatio: 1.5,
  duration: 800,
  flipbook3DTiltAngleUp: 0,
  flipbook3DTiltAngleLeft: 0,
  hasSpiral: false,
  calendarMode: false,
  spiralColor: "#888888",
  pageMode: "auto",
  bookletMode: false,
  readDirection: "ltr",
  flexibility: 1,
  maxDPI: 2,
  fakeZoom: 3,
  progressiveZoom: false,
  maxTextureSize: 3200,
  backGroundSize: "auto",
  backGroundRepeat: { x: 1, y: 1 },
  sceneR: { x: 0, y: 0 },
  sceneP: { x: 0, y: 0 },
  cameraZ: { x: 0, y: 0 },
  page1: { x: 0, y: 0 },
  page2: { x: 0, y: 0 },
  page3: { x: 0, y: 0 },
  pageSize: "auto",
  pageScale: "fit",
  enableDebugLog: false,
  mockupMode: false,
  texturePowerOfTwo: false,
  restrictOrbitControl: true,
  pageRotation: 0,
};

export interface PDFOutlineItem {
  title: string;
  dest: string | unknown[] | null;
  items: PDFOutlineItem[];
}

export interface PDFPageViewportOptions {
  scale: number;
  rotation?: number;
  offsetX?: number;
  offsetY?: number;
  dontFlip?: boolean;
}

export interface PDFPageViewport {
  width: number;
  height: number;
  scale: number;
  rotation: number;
}

export interface PDFPageRenderParameters {
  canvasContext: CanvasRenderingContext2D;
  viewport: PDFPageViewport;
}

export interface PDFPageRenderTask {
  promise: Promise<void>;
  cancel: () => void;
}

export interface PDFPageProxy {
  getViewport: (options: PDFPageViewportOptions) => PDFPageViewport;
  render: (params: PDFPageRenderParameters) => PDFPageRenderTask;
}

export interface PDFDocumentProxy {
  getOutline: () => Promise<PDFOutlineItem[] | null>;
  getDestination: (destName: string) => Promise<unknown[] | null>;
  getPageIndex: (ref: unknown) => Promise<number>;
  getPage: (pageNumber: number) => Promise<PDFPageProxy>;
  numPages: number;
}

export interface ResolvedOutlineItem {
  title: string;
  pageNumber: number | null;
  items: ResolvedOutlineItem[];
}

function isPDFDocumentProxy(obj: unknown): obj is PDFDocumentProxy {
  return (
    typeof obj === "object" &&
    obj !== null &&
    "getOutline" in obj &&
    typeof (obj as Record<string, unknown>).getOutline === "function" &&
    "getDestination" in obj &&
    typeof (obj as Record<string, unknown>).getDestination === "function" &&
    "getPageIndex" in obj &&
    typeof (obj as Record<string, unknown>).getPageIndex === "function" &&
    "getPage" in obj &&
    typeof (obj as Record<string, unknown>).getPage === "function"
  );
}

function isPDFOutlineItemArray(arr: unknown): arr is PDFOutlineItem[] {
  if (!Array.isArray(arr)) return false;
  return arr.every((item) => {
    if (typeof item !== "object" || item === null) return false;
    const record = item as Record<string, unknown>;
    return (
      "title" in record &&
      typeof record.title === "string" &&
      "items" in record &&
      Array.isArray(record.items)
    );
  });
}

async function resolveOutline(
  pdfDoc: PDFDocumentProxy,
  items: PDFOutlineItem[]
): Promise<ResolvedOutlineItem[]> {
  const resolved: ResolvedOutlineItem[] = [];

  for (const item of items) {
    let pageNumber: number | null = null;
    const dest = item.dest;

    if (dest) {
      let destArray: unknown[] | null = null;
      if (typeof dest === "string") {
        try {
          const res = await pdfDoc.getDestination(dest);
          if (Array.isArray(res)) {
            destArray = res;
          }
        } catch (e) {
          console.warn("Error getting destination for named dest:", dest, e);
        }
      } else if (Array.isArray(dest)) {
        destArray = dest;
      }

      if (destArray && destArray.length > 0) {
        const pageRef = destArray[0];
        if (typeof pageRef === "object" && pageRef !== null) {
          try {
            const pageIndex = await pdfDoc.getPageIndex(pageRef);
            if (typeof pageIndex === "number" && pageIndex >= 0) {
              pageNumber = pageIndex + 1;
            }
          } catch (e) {
            console.warn("Error getting page index for ref:", pageRef, e);
          }
        } else if (typeof pageRef === "number") {
          pageNumber = pageRef + 1;
        }
      }
    }

    const resolvedChildren =
      item.items && item.items.length > 0
        ? await resolveOutline(pdfDoc, item.items)
        : [];

    resolved.push({
      title: item.title || "Untitled",
      pageNumber,
      items: resolvedChildren,
    });
  }

  return resolved;
}

export type RecordingStatus = "idle" | "preparing" | "recording" | "finished";

export function useStratumViewer(
  containerRef: React.RefObject<HTMLDivElement | null>,
  source: string | File | null,
  options: ViewerOptions
) {
  const [app, setApp] = useState<StratumAppInstance | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [outline, setOutline] = useState<ResolvedOutlineItem[] | null>(null);
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [isRTL, setIsRTL] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState<RecordingStatus>("idle");
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [zoomValue, setZoomValue] = useState(1);
  const [zoomBounds, setZoomBounds] = useState({ min: 1, max: 1 });

  const appRef = useRef<StratumAppInstance | null>(null);
  const sourceUrlRef = useRef<string | null>(null);

  const syncZoomState = useCallback((instance?: StratumAppInstance | null) => {
    const activeApp = instance ?? appRef.current;
    if (!activeApp) {
      setZoomValue(1);
      setZoomBounds({ min: 1, max: 1 });
      return;
    }

    setZoomValue(activeApp.zoomValue ?? 1);
    setZoomBounds({
      min: activeApp.viewer?.minZoom ?? 1,
      max: activeApp.viewer?.maxZoom ?? 1,
    });
  }, []);

  // Helper to extract fingerprint from PDF document
  const getFingerprint = useCallback((pdfDoc: { fingerprints?: string[]; fingerprint?: string }): string | undefined => {
    if (pdfDoc.fingerprints && pdfDoc.fingerprints.length > 0) {
      return pdfDoc.fingerprints[0];
    }
    return pdfDoc.fingerprint;
  }, []);

  // Cleanup active source URL
  const cleanupSourceUrl = useCallback(() => {
    if (sourceUrlRef.current && sourceUrlRef.current.startsWith("blob:")) {
      URL.revokeObjectURL(sourceUrlRef.current);
      sourceUrlRef.current = null;
    }
  }, []);

  // Sync state helpers
  const handlePageChanged = useCallback((instance: StratumAppInstance) => {
    setCurrentPage(instance.currentPageNumber);
    const docFingerprint = getFingerprint(instance.provider.pdfDocument);
    if (docFingerprint) {
      db.file.put({
        id: docFingerprint,
        page: instance.currentPageNumber,
        updatedAt: Date.now(),
      }).catch((err: Error) => {
        console.error("Failed to save page progress:", err);
      });
    }
  }, [getFingerprint]);

  const handleDocumentLoad = useCallback((instance: StratumAppInstance) => {
    const docFingerprint = getFingerprint(instance.provider.pdfDocument);
    if (!docFingerprint) {
      return;
    }
    db.file.get(docFingerprint).then((record) => {
      if (record) {
        const validPage = instance.getValidPage(record.page);
        instance.currentPageNumber = validPage;
        setCurrentPage(validPage);
        instance.gotoPage(validPage);
      }
    }).catch((err: Error) => {
      console.error("Failed to load page progress:", err);
    });
  }, [getFingerprint]);

  // Synchronize container background color directly to bypass React inline-style warning
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.style.backgroundColor = options.backgroundColor;
    }
  }, [containerRef, options.backgroundColor]);

  // Main initialization effect
  useEffect(() => {
    setOutline(null);
    if (!containerRef.current || !source) {
      setIsReady(false);
      setApp(null);
      appRef.current = null;
      syncZoomState(null);
      return;
    }

    const STRATUM = window.STRATUM;
    const jQuery = (window as unknown as { jQuery: (el: unknown) => { dearviewer?: (opts: Record<string, unknown>) => StratumAppInstance } }).jQuery;

    if (!STRATUM || !jQuery) {
      console.error("Stratum engine or jQuery not loaded");
      return;
    }

    setLoading(true);
    cleanupSourceUrl();

    let resolvedSource = "";
    if (typeof source === "string") {
      resolvedSource = source;
    } else {
      resolvedSource = URL.createObjectURL(source);
      sourceUrlRef.current = resolvedSource;
    }

    // Configure static defaults based on user settings
    STRATUM.defaults.enableDebugLog = options.enableDebugLog;
    STRATUM.defaults.mockupMode = options.mockupMode;
    STRATUM.defaults.cachePDFTexture = options.mockupMode;
    STRATUM.defaults.instantTextureProcess = options.mockupMode;
    STRATUM.defaults.texturePowerOfTwo = options.texturePowerOfTwo;
    STRATUM.defaults.restrictOrbitControl = options.restrictOrbitControl;
    STRATUM.defaults.pageSize = options.pageSize;
    STRATUM.defaults.pageScale = options.pageScale;
    STRATUM.defaults.pageRotation = options.pageRotation;
    STRATUM.defaults.zoomRatio = options.zoomRatio;
    STRATUM.defaults.duration = options.duration;
    STRATUM.defaults.controlsPosition = "hidden";

    // Create container element
    const viewerElement = document.createElement("div");
    viewerElement.className = "w-full h-full";
    containerRef.current.innerHTML = "";
    containerRef.current.appendChild(viewerElement);

    const jqueryElement = jQuery(viewerElement);

    // Initialize application instance
    const appInstance = new STRATUM.Application({
      source: resolvedSource,
      element: jqueryElement,
      height: "100%",
      viewerType: options.viewerType.includes("flipbook") ? "flipbook" : options.viewerType,
      is3D: options.is3D,
      zoomRatio: options.zoomRatio,
      maxDPI: options.maxDPI,
      fakeZoom: options.fakeZoom,
      progressiveZoom: options.progressiveZoom,
      maxTextureSize: options.maxTextureSize,
      flexibility: options.flexibility,
      backgroundColor: options.backgroundColor,
      pageMode: options.pageMode,
      singlePageMode: options.bookletMode ? "booklet" : "zoom",
      readDirection: options.readDirection === "ltr" ? STRATUM.READ_DIRECTION.LTR : STRATUM.READ_DIRECTION.RTL,
      duration: options.duration,
      flipbook3DTiltAngleUp: options.flipbook3DTiltAngleUp,
      flipbook3DTiltAngleLeft: options.flipbook3DTiltAngleLeft,
      cover3DType: options.cover3DType,
      color3DCover: options.color3DCover,
      flipbookHardPages: options.flipbookHardPages,
      stackCount: options.stackCount,
      color3DSheets: options.color3DSheets,
      spiralColor: options.spiralColor,
      hasSpiral: options.hasSpiral,
      calendarMode: options.calendarMode,
      allControls: "",
      controlsPosition: "hidden",
      onDocumentLoad: (instance: StratumAppInstance) => {
        handleDocumentLoad(instance || appInstance);
      },
      onReady: (instance: StratumAppInstance) => {
        const active = instance || appInstance;
        appRef.current = active;
        setApp(active);
        setIsReady(true);
        setLoading(false);
        setPageCount(active.pageCount);
        setIsRTL(active.isRTL);
        syncZoomState(active);

        // Fetch PDF outline if available
        const pdfDoc = active.provider?.pdfDocument;
        if (pdfDoc && isPDFDocumentProxy(pdfDoc)) {
          setPdfDocument(pdfDoc);
          pdfDoc.getOutline().then((rawOutline) => {
            if (isPDFOutlineItemArray(rawOutline)) {
              resolveOutline(pdfDoc, rawOutline).then((resolved) => {
                setOutline(resolved);
              }).catch((err: Error) => {
                console.error("Failed to resolve PDF outline:", err);
              });
            }
          }).catch((err: Error) => {
            console.error("Failed to get PDF outline:", err);
          });
        }
      },
      onPageChanged: (instance: StratumAppInstance) => {
        handlePageChanged(instance || appInstance);
      },
    });

    return () => {
      if (appRef.current) {
        try {
          const jq = (window as unknown as { jQuery: (el: unknown) => { remove: () => void } }).jQuery;
          if (jq && viewerElement) {
            jq(viewerElement).remove();
          }
        } catch (e) {
          console.error("Cleanup error:", e);
        }
      }
      cleanupSourceUrl();
      setIsReady(false);
      setOutline(null);
      setPdfDocument(null);
      setApp(null);
      setIsRTL(false);
      appRef.current = null;
    };
  }, [
    source,
    options.enableDebugLog,
    options.mockupMode,
    options.texturePowerOfTwo,
    options.pageSize,
    options.pageScale,
    options.viewerType,
    options.is3D,
    options.maxDPI,
    options.fakeZoom,
    options.progressiveZoom,
    options.maxTextureSize,
    options.pageMode,
    options.bookletMode,
    options.readDirection,
    options.cover3DType,
    options.flipbookHardPages,
    options.stackCount,
    options.hasSpiral,
    options.calendarMode,
    options.restrictOrbitControl,
    handleDocumentLoad,
    handlePageChanged,
    cleanupSourceUrl,
    containerRef,
    syncZoomState,
  ]);

  // Synchronize dynamic parameters without full restart when possible
  useEffect(() => {
    const appInstance = appRef.current;
    if (!appInstance || !isReady) return;

    const THREE = window.THREE;
    const is3DActive = options.is3D === true || options.is3D === "true" || options.is3D === "flat3D";

    // Update backdrop styles
    if (appInstance.backGround) {
      appInstance.backGround.css({ backgroundColor: options.backgroundColor });
    }

    // Dynamic cover & sheets coloring
    if (appInstance.viewer) {
      if (is3DActive) {
        if (options.color3DCover && typeof appInstance.viewer.setcolor3DCover === "function") {
          appInstance.viewer.setcolor3DCover(options.color3DCover);
        }

        if (options.color3DSheets && THREE) {
          const threeColor = new THREE.Color(options.color3DSheets);
          if (appInstance.viewer.rightSheets) {
            appInstance.viewer.rightSheets.setMatColor(options.color3DSheets);
          }
          if (appInstance.viewer.leftSheets) {
            appInstance.viewer.leftSheets.setMatColor(options.color3DSheets);
          }
          if (appInstance.viewer.sheets) {
            appInstance.viewer.sheets.forEach((sheet) => {
              sheet.matColor = threeColor;
            });
          }
          appInstance.renderRequestStart();
        }

        // Spiral Color update
        if (options.spiralColor && THREE) {
          const spirals = (appInstance.viewer as unknown as { spirals?: { children: { material: { color: unknown } }[] } }).spirals;
          if (spirals && spirals.children) {
            const threeColor = new THREE.Color(options.spiralColor);
            spirals.children.forEach((spiral) => {
              spiral.material.color = threeColor;
            });
            appInstance.renderRequestStart();
          }
        }
      }

      // Paper flexibility
      appInstance.viewer.flexibility = options.flexibility;
      if (typeof appInstance.viewer.updateCSSLayer === "function") {
        appInstance.viewer.updateCSSLayer();
      }
      appInstance.viewer.refresh();
    }

    // Numerical params
    appInstance.options.zoomRatio = options.zoomRatio;
    appInstance.options.duration = options.duration;
    appInstance.options.flipbook3DTiltAngleUp = options.flipbook3DTiltAngleUp;
    appInstance.options.flipbook3DTiltAngleLeft = options.flipbook3DTiltAngleLeft;

    if (appInstance.viewer) {
      appInstance.resize();
    }
  }, [
    isReady,
    options.backgroundColor,
    options.color3DCover,
    options.color3DSheets,
    options.spiralColor,
    options.flexibility,
    options.zoomRatio,
    options.duration,
    options.flipbook3DTiltAngleUp,
    options.flipbook3DTiltAngleLeft,
    options.is3D,
  ]);

  // Sync scene mockup parameters if mockup mode is active
  useEffect(() => {
    const appInstance = appRef.current;
    if (!appInstance || !isReady || !appInstance.viewer || !appInstance.viewer.stage || !options.mockupMode) return;

    const stage = appInstance.viewer.stage;
    const camera = appInstance.viewer.camera;
    const pageN = appInstance.currentPageNumber;

    // Apply rotation
    stage.canvas[0].style.transform = `rotate(${options.pageRotation}deg)`;

    // Rotate stage scene
    const stageR = (stage as unknown as { rotation: { x: number; z: number } }).rotation;
    const stageP = (stage as unknown as { position: { x: number; y: number } }).position;

    if (stageR) {
      stageR.x = -options.sceneR.y * Math.PI / 180;
      stageR.z = -options.sceneR.x * Math.PI / 180;
    }

    if (stageP) {
      stageP.x = options.sceneP.x;
      stageP.y = options.sceneP.y;
    }

    if (camera && camera.position) {
      camera.position.z = options.cameraZ.y;
    }

    // Retrieve sheets bend angles
    try {
      const p1 = appInstance.viewer.getPageByNumber(pageN - 2)?.sheet;
      const p2 = appInstance.viewer.getPageByNumber(pageN)?.sheet;
      const p3 = appInstance.viewer.getPageByNumber(pageN + 2)?.sheet;

      if (p1) {
        p1.sheetAngle = options.page1.x;
        p1.curveAngle = options.page1.y;
        p1.updateAngle();
      }
      if (p2) {
        p2.sheetAngle = options.page2.x;
        p2.curveAngle = options.page2.y;
        p2.updateAngle();
      }
      if (p3) {
        p3.sheetAngle = options.page3.x;
        p3.curveAngle = options.page3.y;
        p3.updateAngle();
      }
    } catch (e) {
      // Occurs if pages are out of bounds or not loaded
    }

    appInstance.viewer.stage.render();
  }, [
    isReady,
    options.mockupMode,
    options.sceneR,
    options.sceneP,
    options.cameraZ,
    options.page1,
    options.page2,
    options.page3,
    options.pageRotation,
    currentPage,
  ]);

  // Screenshot capture action
  const takeScreenshot = useCallback(() => {
    const appInstance = appRef.current;
    if (!appInstance || !appInstance.viewer || !appInstance.viewer.stage) return;

    appInstance.viewer.stage.render();
    const canvas = appInstance.viewer.stage.canvas?.[0];
    if (!canvas) return;

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `stratum-snapshot-${Date.now()}.png`;
      link.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }, []);

  // Video recording actions
  const startRecording = useCallback(() => {
    const appInstance = appRef.current;
    if (!appInstance || !appInstance.viewer || !appInstance.viewer.stage || recordingStatus !== "idle") return;

    const ground = appInstance.viewer.stage.ground;
    const oldMaterial = ground.material;
    const oldShadowMaterial = ground.shadowMaterial;

    // Temporarily replace ground texture material for clear recording backdrop
    const THREE = window.THREE;
    if (THREE) {
      ground.shadowMaterial = ground.material;
      ground.material = ground.oldMaterial;
      const mats = ground.material as { color: unknown }[];
      if (Array.isArray(mats) && mats[4]) {
        mats[4].color = new THREE.Color(options.backgroundColor);
      }
    }

    setRecordingStatus("preparing");
    setRecordedVideoUrl(null);

    // Save previous settings to restore later
    const prevDuration = appInstance.options.duration;
    appInstance.options.duration = 800;
    appInstance.resize();

    // Prepare pages cache by cycling
    appInstance.gotoPage(2);

    const canvas = appInstance.viewer.stage.canvas[0];
    const stream = canvas.captureStream(25);

    let recorder: MediaRecorder;
    const mimeTypes = [
      'video/mp4; codecs="avc1.42E01E"',
      "video/webm; codecs=vp9",
      "video/webm",
    ];

    let selectedMime = "";
    for (const mime of mimeTypes) {
      if (MediaRecorder.isTypeSupported(mime)) {
        selectedMime = mime;
        break;
      }
    }

    try {
      recorder = new MediaRecorder(stream, {
        audioBitsPerSecond: 0,
        videoBitsPerSecond: 5000000,
        mimeType: selectedMime || undefined,
      });
    } catch (e) {
      console.warn("MediaRecorder creation error, falling back:", e);
      recorder = new MediaRecorder(stream);
    }

    let chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunks.push(e.data);
      }
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: selectedMime || "video/webm" });
      chunks = [];
      const videoUrl = URL.createObjectURL(blob);
      setRecordedVideoUrl(videoUrl);
      setRecordingStatus("finished");

      // Reset styles and settings
      appInstance.options.duration = prevDuration;
      if (THREE) {
        ground.material = oldMaterial;
        ground.shadowMaterial = oldShadowMaterial;
      }
      appInstance.resize();
      appInstance.viewer.refresh();
    };

    let timeSpent = 0;
    const flipStep = 200;
    let stagePhase: "preparing" | "recording" | "stopping" = "preparing";

    const recordingInterval = setInterval(() => {
      if (timeSpent < 2000) {
        appInstance.next();
      } else if (timeSpent < 3000) {
        // Pause
      } else if (timeSpent < 4000) {
        appInstance.next();
      } else if (timeSpent < 5000) {
        appInstance.end();
      } else if (timeSpent < 7000) {
        appInstance.prev();
      } else if (timeSpent < 8000) {
        appInstance.start();
      }

      timeSpent += flipStep;

      if (timeSpent > 10000) {
        if (stagePhase === "preparing") {
          stagePhase = "recording";
          setRecordingStatus("recording");
          recorder.start();
          timeSpent = 0;
        } else if (stagePhase === "recording") {
          stagePhase = "stopping";
          recorder.stop();
          clearInterval(recordingInterval);
        }
      }
    }, flipStep);
  }, [options.backgroundColor, recordingStatus]);

  // Bind keyboard shortcuts (Alt+Q for snapshot, Alt+R for record)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === "q") {
        e.preventDefault();
        takeScreenshot();
      } else if (e.altKey && e.key.toLowerCase() === "r") {
        e.preventDefault();
        startRecording();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [takeScreenshot, startRecording]);

  // Clear video recording url if needed
  const resetRecording = useCallback(() => {
    if (recordedVideoUrl) {
      URL.revokeObjectURL(recordedVideoUrl);
      setRecordedVideoUrl(null);
    }
    setRecordingStatus("idle");
  }, [recordedVideoUrl]);

  return {
    isReady,
    currentPage,
    pageCount,
    isRTL,
    zoomValue,
    canZoomIn: zoomValue < zoomBounds.max,
    canZoomOut: zoomValue > zoomBounds.min,
    loading,
    recordingStatus,
    recordedVideoUrl,
    takeScreenshot,
    startRecording,
    resetRecording,
    outline,
    pdfDocument,
    forceRedraw: () => {
      if (appRef.current?.viewer) {
        appRef.current.resize();
        appRef.current.viewer.refresh();
      }
    },
    gotoPage: (page: number) => appRef.current?.gotoPage(page),
    nextPage: () => appRef.current?.next(),
    prevPage: () => appRef.current?.prev(),
    firstPage: () => appRef.current?.start(),
    lastPage: () => appRef.current?.end(),
    zoomIn: () => {
      appRef.current?.zoom(1);
      syncZoomState();
    },
    zoomOut: () => {
      appRef.current?.zoom(-1);
      syncZoomState();
    },
  };
}
