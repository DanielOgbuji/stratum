import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useAutoPlay } from "./use-autoplay"

describe("useAutoPlay", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("should initialize in non-playing state", () => {
    const onNextPage = vi.fn()
    const { result } = renderHook(() => useAutoPlay(onNextPage))

    expect(result.current.isPlaying).toBe(false)
  })

  it("should start playing and trigger callback on interval", () => {
    const onNextPage = vi.fn()
    const { result } = renderHook(() => useAutoPlay(onNextPage))

    act(() => {
      result.current.toggleAutoPlay()
    })

    expect(result.current.isPlaying).toBe(true)

    // Advance time by 3500ms
    act(() => {
      vi.advanceTimersByTime(3500)
    })

    expect(onNextPage).toHaveBeenCalledTimes(1)

    // Advance time by another 3500ms
    act(() => {
      vi.advanceTimersByTime(3500)
    })

    expect(onNextPage).toHaveBeenCalledTimes(2)
  })

  it("should stop triggering callback when toggled off", () => {
    const onNextPage = vi.fn()
    const { result } = renderHook(() => useAutoPlay(onNextPage))

    // Start
    act(() => {
      result.current.toggleAutoPlay()
    })
    expect(result.current.isPlaying).toBe(true)

    // Stop
    act(() => {
      result.current.toggleAutoPlay()
    })
    expect(result.current.isPlaying).toBe(false)

    act(() => {
      vi.advanceTimersByTime(3500)
    })

    expect(onNextPage).not.toHaveBeenCalled()
  })

  it("should cleanup timer on unmount", () => {
    const onNextPage = vi.fn()
    const { result, unmount } = renderHook(() => useAutoPlay(onNextPage))

    act(() => {
      result.current.toggleAutoPlay()
    })

    unmount()

    act(() => {
      vi.advanceTimersByTime(3500)
    })

    expect(onNextPage).not.toHaveBeenCalled()
  })
})
