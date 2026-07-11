import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { StratumAppInstance } from "./use-stratum-viewer"
import { useViewerRecorder } from "./use-viewer-recorder"

describe("useViewerRecorder", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "MediaRecorder",
      vi.fn().mockImplementation(() => ({
        start: vi.fn(),
        stop: vi.fn(),
        state: "inactive",
        ondataavailable: null,
        onstop: null,
      }))
    )

    // Mock HTMLCanvasElement.prototype.captureStream
    HTMLCanvasElement.prototype.captureStream = vi.fn().mockReturnValue({
      getVideoTracks: () => [],
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("initializes in idle state", () => {
    const { result } = renderHook(() => useViewerRecorder("#000000"))
    expect(result.current.recordingStatus).toBe("idle")
    expect(result.current.recordedVideoUrl).toBeNull()
  })

  it("resets recording state correctly", () => {
    const { result } = renderHook(() => useViewerRecorder("#000000"))

    act(() => {
      result.current.resetRecording()
    })

    expect(result.current.recordingStatus).toBe("idle")
  })

  it("aborts recording if pageCount is less than 3", () => {
    const { result } = renderHook(() => useViewerRecorder("#000000"))
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {}) // eslint-disable-line @typescript-eslint/no-empty-function -- suppress console.warn

    const mockAppInstance = {
      pageCount: 2,
      viewer: {
        stage: {
          ground: {},
          canvas: [document.createElement("canvas")],
        },
      },
      options: { duration: 500 },
      gotoPage: vi.fn(),
      resize: vi.fn(),
    } as unknown as StratumAppInstance

    act(() => {
      result.current.startRecording(mockAppInstance)
    })

    expect(result.current.recordingStatus).toBe("idle")
    expect(warnSpy).toHaveBeenCalledWith("Recording requires at least 3 pages")
    warnSpy.mockRestore()
  })

  it("aborts recording if canvas element is missing", () => {
    const { result } = renderHook(() => useViewerRecorder("#000000"))
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {}) // eslint-disable-line @typescript-eslint/no-empty-function -- suppress console.error

    const mockAppInstance = {
      pageCount: 5,
      viewer: {
        stage: {
          ground: {},
          canvas: [],
        },
      },
      options: { duration: 500 },
      gotoPage: vi.fn(),
      resize: vi.fn(),
    } as unknown as StratumAppInstance

    act(() => {
      result.current.startRecording(mockAppInstance)
    })

    expect(result.current.recordingStatus).toBe("idle")
    expect(errorSpy).toHaveBeenCalledWith("Canvas element not found")
    errorSpy.mockRestore()
  })
})
