import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useViewerRecorder } from "./use-viewer-recorder"

describe("useViewerRecorder", () => {
  beforeEach(() => {
    vi.stubGlobal("MediaRecorder", vi.fn().mockImplementation(() => ({
      start: vi.fn(),
      stop: vi.fn(),
      state: "inactive",
      ondataavailable: null,
      onstop: null,
    })))
    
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
})
