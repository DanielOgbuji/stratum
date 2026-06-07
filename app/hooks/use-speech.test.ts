import { renderHook, act } from "@testing-library/react"
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest"
import { useSpeech, resetSpeechQueueForTesting } from "./use-speech"
import { db } from "~/lib/db"

describe("useSpeech", () => {
  let originalAudio: any
  let originalSpeechSynthesis: any
  let originalFetch: any

  const mockAudioPlay = vi.fn().mockResolvedValue(undefined)
  const mockAudioPause = vi.fn()

  class MockAudio {
    src: string = ""
    play = mockAudioPlay
    pause = mockAudioPause
    onended: (() => void) | null = null
    onerror: ((e: any) => void) | null = null

    constructor(src?: string) {
      if (src) this.src = src
      setTimeout(() => {
        // Trigger ended to simulate play finished
        if (this.onended) this.onended()
      }, 10)
    }
  }

  const mockSpeak = vi.fn().mockImplementation((utterance: any) => {
    if (utterance.onstart) utterance.onstart()
    setTimeout(() => {
      if (utterance.onend) utterance.onend()
    }, 10)
  })
  const mockCancel = vi.fn()
  const mockGetVoices = vi.fn().mockReturnValue([
    { name: "Google US English Natural", lang: "en-US" }
  ])

  const mockSpeechSynthesis = {
    speak: mockSpeak,
    cancel: mockCancel,
    getVoices: mockGetVoices,
  }

  class MockSpeechSynthesisUtterance {
    text: string = ""
    voice: any = null
    onstart: (() => void) | null = null
    onend: (() => void) | null = null
    onerror: (() => void) | null = null
    constructor(text: string) {
      this.text = text
    }
  }

  beforeEach(async () => {
    if (typeof window !== "undefined") {
      originalAudio = window.Audio
      originalSpeechSynthesis = window.speechSynthesis
      originalFetch = window.fetch

      window.Audio = MockAudio as any
      Object.defineProperty(window, "speechSynthesis", {
        value: mockSpeechSynthesis,
        configurable: true,
        writable: true,
      })
      Object.defineProperty(window, "SpeechSynthesisUtterance", {
        value: MockSpeechSynthesisUtterance,
        configurable: true,
        writable: true,
      })
    }

    vi.stubEnv("VITE_GEMINI_API_KEY", "mock-key")
    vi.clearAllMocks()
    resetSpeechQueueForTesting()
    await db.speechCache.clear()
  })

  afterEach(() => {
    if (typeof window !== "undefined") {
      window.Audio = originalAudio
      Object.defineProperty(window, "speechSynthesis", {
        value: originalSpeechSynthesis,
        configurable: true,
        writable: true,
      })
      window.fetch = originalFetch
    }
    vi.unstubAllEnvs()
  })

  it("initializes with default status", () => {
    const { result } = renderHook(() => useSpeech())
    expect(result.current.isListening).toBe(false)
    expect(result.current.isTranscribing).toBe(false)
    expect(result.current.transcript).toBe("")
    expect(result.current.speechError).toBe(null)
  })

  it("uses local TTS fallback when API keys/fetching fails", async () => {
    // Mock fetch to reject or throw error
    window.fetch = vi.fn().mockRejectedValue(new Error("Network Error"))

    const onSpeakEnd = vi.fn()
    const { result } = renderHook(() => useSpeech({ onSpeakEnd }))

    await act(async () => {
      await result.current.speak("Hello this is a math $x=y$ equation")
    })

    // Assert that local fallback speak was called with cleaned text
    expect(mockSpeak).toHaveBeenCalled()
    const utterance = mockSpeak.mock.calls[0][0]
    expect(utterance.text).toBe("Hello this is a math x=y equation")
  })

  it("successfully synthesizes speech using Gemini when fetch succeeds", async () => {
    // Mock successful fetch response from gemini-3.1-flash-tts-preview
    const mockPcmBase64 = "SGVsbG8=" // Base64 for "Hello"
    window.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  inlineData: {
                    mimeType: "audio/l16; rate=24000; channels=1",
                    data: mockPcmBase64,
                  },
                },
              ],
            },
          },
        ],
      }),
    })

    const onSpeakEnd = vi.fn()
    const { result } = renderHook(() => useSpeech({ onSpeakEnd }))

    await act(async () => {
      await result.current.speak("Hello world: $x=y$")
    })

    // Should play via browser Audio element instead of local speech synthesis fallback
    expect(mockAudioPlay).toHaveBeenCalled()
    expect(mockSpeak).not.toHaveBeenCalled()
  })

  it("routes plain text directly to local speech synthesis without calling Gemini", async () => {
    const mockFetch = vi.fn()
    window.fetch = mockFetch

    const { result } = renderHook(() => useSpeech())

    await act(async () => {
      await result.current.speak("Hello, this is a plain text sentence.")
    })

    expect(mockFetch).not.toHaveBeenCalled()
    expect(mockSpeak).toHaveBeenCalled()
    const utterance = mockSpeak.mock.calls[0][0]
    expect(utterance.text).toBe("Hello, this is a plain text sentence.")
  })

  it("routes math text to Gemini speech synthesis", async () => {
    const mockPcmBase64 = "SGVsbG8=" // Base64 for "Hello"
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  inlineData: {
                    mimeType: "audio/l16; rate=24000; channels=1",
                    data: mockPcmBase64,
                  },
                },
              ],
            },
          },
        ],
      }),
    })
    window.fetch = mockFetch

    const { result } = renderHook(() => useSpeech())

    await act(async () => {
      await result.current.speak("Let's solve the formula: $x^2 + y^2 = z^2$")
    })

    expect(mockFetch).toHaveBeenCalled()
    expect(mockAudioPlay).toHaveBeenCalled()
    expect(mockSpeak).not.toHaveBeenCalled()
  })

  it("routes unicode math/Greek symbols to Gemini speech synthesis", async () => {
    const mockPcmBase64 = "SGVsbG8="
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/l16; rate=24000; channels=1", data: mockPcmBase64 } }] } }],
      }),
    })
    window.fetch = mockFetch

    const { result } = renderHook(() => useSpeech())

    await act(async () => {
      await result.current.speak("The constant π is roughly 3.14")
    })

    expect(mockFetch).toHaveBeenCalled()
    expect(mockAudioPlay).toHaveBeenCalled()
    expect(mockSpeak).not.toHaveBeenCalled()
  })

  it("preloads and caches audio, reusing it for subsequent speak calls", async () => {
    const mockPcmBase64 = "SGVsbG8="
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/l16; rate=24000; channels=1", data: mockPcmBase64 } }] } }],
      }),
    })
    window.fetch = mockFetch

    const { result } = renderHook(() => useSpeech())

    // 1. Preload the text
    act(() => {
      result.current.preload("This is formula preload: $x+y=z$")
    })

    // Flush microtasks and wait for queue processor to run and complete fetch
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    expect(mockFetch).toHaveBeenCalledTimes(1)
    mockFetch.mockClear()

    // 2. Speak the text (should hit cache)
    act(() => {
      result.current.speak("This is formula preload: $x+y=z$")
    })

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    expect(mockFetch).not.toHaveBeenCalled()
    expect(mockAudioPlay).toHaveBeenCalled()
  })

  it("updates isSpeakingLoading and speakingText states during speech lifecycle", async () => {
    const mockPcmBase64 = "SGVsbG8="
    let resolveFetch: any
    const fetchPromise = new Promise((resolve) => {
      resolveFetch = resolve
    })

    window.fetch = vi.fn().mockImplementation(() => fetchPromise.then(() => ({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/l16; rate=24000; channels=1", data: mockPcmBase64 } }] } }],
      })
    })))

    const { result } = renderHook(() => useSpeech())

    let speakPromise: Promise<void>
    act(() => {
      speakPromise = result.current.speak("Loading state test: $x+y=z$")
    })

    // States should be loading
    expect(result.current.isSpeakingLoading).toBe(true)
    expect(result.current.speakingText).toBe("Loading state test: $x+y=z$")

    // Resolve API fetch
    await act(async () => {
      resolveFetch()
      await speakPromise
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    // States should be reset
    expect(result.current.isSpeakingLoading).toBe(false)
    expect(result.current.speakingText).toBe(null)
  })

  it("cancels previous concurrent speak calls to prevent overlapping playback", async () => {
    const mockPcmBase64 = "SGVsbG8="
    const fetches: any[] = []
    window.fetch = vi.fn().mockImplementation(() => {
      let resolveFetch: any
      const p = new Promise((resolve) => { resolveFetch = resolve })
      fetches.push({ p, resolveFetch })
      return p.then(() => ({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/l16; rate=24000; channels=1", data: mockPcmBase64 } }] } }],
        })
      }))
    })

    const { result } = renderHook(() => useSpeech())

    let speakPromise1: Promise<void>
    let speakPromise2: Promise<void>

    act(() => {
      speakPromise1 = result.current.speak("First formula: $a+b=c$")
    })

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    act(() => {
      speakPromise2 = result.current.speak("Second formula: $x+y=z$")
    })

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    // Resolve both fetches
    await act(async () => {
      fetches[0].resolveFetch()
      fetches[1].resolveFetch()
      await speakPromise1
      await speakPromise2
    })

    // First speak call should have been aborted due to counter mismatch, so audio should have been played only once (for the second request)
    expect(mockAudioPlay).toHaveBeenCalledTimes(1)
  })

  it("differentiates between loading and speaking states", async () => {
    const mockPcmBase64 = "SGVsbG8="
    let resolveFetch: any
    const fetchPromise = new Promise((resolve) => {
      resolveFetch = resolve
    })

    window.fetch = vi.fn().mockImplementation(() => fetchPromise.then(() => ({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/l16; rate=24000; channels=1", data: mockPcmBase64 } }] } }],
      })
    })))

    const { result } = renderHook(() => useSpeech())

    let speakPromise: Promise<void>
    act(() => {
      speakPromise = result.current.speak("Formula text: $a+b=c$")
    })

    // Assert it is loading, NOT speaking/playing yet
    expect(result.current.isSpeakingLoading).toBe(true)
    expect(result.current.isSpeaking).toBe(false)
    expect(result.current.speakingText).toBe("Formula text: $a+b=c$")

    // Resolve API fetch
    await act(async () => {
      resolveFetch()
      await speakPromise
    })

    // Assert it is speaking/playing, NOT loading anymore
    expect(result.current.isSpeakingLoading).toBe(false)
    expect(result.current.isSpeaking).toBe(true)
    expect(result.current.speakingText).toBe("Formula text: $a+b=c$")
  })

  it("pauses/stops playback when speak is called on the already speaking text", async () => {
    const { result } = renderHook(() => useSpeech())

    // Direct plain text -> local speech fallback immediately transitions to speaking/playing
    act(() => {
      result.current.speak("Plain text to speak")
    })

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    expect(result.current.isSpeaking).toBe(true)
    expect(result.current.speakingText).toBe("Plain text to speak")

    // Toggle by speaking same text again
    act(() => {
      result.current.speak("Plain text to speak")
    })

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    // Should stop playing and clear states
    expect(result.current.isSpeaking).toBe(false)
    expect(result.current.speakingText).toBe(null)
  })
})
