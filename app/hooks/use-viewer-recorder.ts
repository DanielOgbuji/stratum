import { useState, useCallback, useEffect, useRef } from "react"
import type { RecordingStatus, StratumAppInstance } from "./use-stratum-viewer"
import { THREE } from "~/lib/stratum-engine-wrapper"

const RECORDING_TIMINGS = {
  FLIP_STEP_MS: 200,
  FORWARD_FLIP_END: 2000,
  PAUSE_END: 3000,
  NEXT_FLIP_END: 4000,
  GO_TO_END: 5000,
  REWIND_END: 7000,
  GO_TO_START: 8000,
  PHASE_DURATION: 10000,
}

/**
 * Custom hook to isolate and manage MediaRecorder WebM/MP4 canvas capturing
 * for the Stratum 3D Flipbook Viewer.
 */
export function useViewerRecorder(backgroundColor: string) {
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [recordingStatus, setRecordingStatus] =
    useState<RecordingStatus>("idle")
  // eslint-disable-next-line local-rules/no-invisible-state -- hook returns state to consuming components
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null)

  const activeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const activeRecorderRef = useRef<MediaRecorder | null>(null)

  // Cleanup timers and active recording on unmount
  const cleanupRecorder = useCallback(() => {
    if (activeIntervalRef.current) {
      clearInterval(activeIntervalRef.current)
      activeIntervalRef.current = null
    }
    if (
      activeRecorderRef.current &&
      activeRecorderRef.current.state !== "inactive"
    ) {
      activeRecorderRef.current.stop()
    }
  }, [])

  useEffect(() => {
    return () => {
      cleanupRecorder()
    }
  }, [cleanupRecorder])

  const resetRecording = useCallback(() => {
    if (recordedVideoUrl) {
      URL.revokeObjectURL(recordedVideoUrl)
      setRecordedVideoUrl(null)
    }
    setRecordingStatus("idle")
  }, [recordedVideoUrl])

  const startRecording = useCallback(
    (appInstance: StratumAppInstance | null) => {
      if (
        !appInstance?.viewer?.stage ||
        recordingStatus !== "idle"
      ) {
        return
      }

      if (appInstance.pageCount < 3) {
        console.warn("Recording requires at least 3 pages")
        setRecordingStatus("idle")
        return
      }

      const stage = appInstance.viewer.stage
      const canvas = stage.canvas[0]
      if (!canvas) {
        console.error("Canvas element not found")
        setRecordingStatus("idle")
        return
      }

      const ground = stage.ground
      if (!ground) {
        console.error("Ground element not found")
        setRecordingStatus("idle")
        return
      }
      const oldMaterial = ground.material
      const oldShadowMaterial = ground.shadowMaterial

      // Temporarily replace ground texture material for clear recording backdrop
      if (THREE && ground.material && ground.oldMaterial) {
        try {
          ground.shadowMaterial = ground.material
          ground.material = ground.oldMaterial
          if (
            Array.isArray(ground.material) &&
            ground.material[4] &&
            "color" in ground.material[4]
          ) {
            const mats = ground.material as { color: unknown }[]
            mats[4].color = new (THREE as unknown as { Color: new (c: string) => unknown }).Color(backgroundColor)
          }
        } catch (err) {
          console.error("Failed to set ground material:", err)
          setRecordingStatus("idle")
          return
        }
      }

      setRecordingStatus("preparing")
      setRecordedVideoUrl(null)

      // Save previous settings to restore later
      const prevDuration = appInstance.options.duration as number
      appInstance.options.duration = 800
      appInstance.resize()

      // Prepare pages cache by cycling
      appInstance.gotoPage(2)

      const stream = canvas.captureStream(25)

      let recorder: MediaRecorder
      const mimeTypes = [
        'video/mp4; codecs="avc1.42E01E"',
        "video/webm; codecs=vp9",
        "video/webm",
      ]

      let selectedMime = ""
      for (const mime of mimeTypes) {
        if (MediaRecorder.isTypeSupported(mime)) {
          selectedMime = mime
          break
        }
      }

      try {
        recorder = new MediaRecorder(stream, {
          audioBitsPerSecond: 0,
          videoBitsPerSecond: 5000000,
          mimeType: selectedMime || undefined,
        })
      } catch (e) {
        console.warn("MediaRecorder creation error, falling back:", e)
        recorder = new MediaRecorder(stream)
      }

      activeRecorderRef.current = recorder
      let chunks: Blob[] = []

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunks.push(e.data)
        }
      }

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType })
        chunks = []
        const videoUrl = URL.createObjectURL(blob)
        setRecordedVideoUrl(videoUrl)
        setRecordingStatus("finished")

        // Reset styles and settings
        appInstance.options.duration = prevDuration
        if (THREE) {
          ground.material = oldMaterial
          ground.shadowMaterial = oldShadowMaterial
        }
        appInstance.resize()
        appInstance.viewer.refresh()
        activeRecorderRef.current = null
      }

      let timeSpent = 0
      let stagePhase: "preparing" | "recording" | "stopping" = "preparing"

      activeIntervalRef.current = setInterval(() => {
        if (timeSpent < RECORDING_TIMINGS.FORWARD_FLIP_END) {
          appInstance.next()
        } else if (timeSpent < RECORDING_TIMINGS.PAUSE_END) {
          // Pause
        } else if (timeSpent < RECORDING_TIMINGS.NEXT_FLIP_END) {
          appInstance.next()
        } else if (timeSpent < RECORDING_TIMINGS.GO_TO_END) {
          appInstance.end()
        } else if (timeSpent < RECORDING_TIMINGS.REWIND_END) {
          appInstance.prev()
        } else if (timeSpent < RECORDING_TIMINGS.GO_TO_START) {
          appInstance.start()
        }

        timeSpent += RECORDING_TIMINGS.FLIP_STEP_MS

        if (timeSpent > RECORDING_TIMINGS.PHASE_DURATION) {
          if (stagePhase === "preparing") {
            stagePhase = "recording"
            setRecordingStatus("recording")
            recorder.start()
            timeSpent = 0
          } else if (stagePhase === "recording") {
            stagePhase = "stopping"
            recorder.stop()
            if (activeIntervalRef.current) {
              clearInterval(activeIntervalRef.current)
              activeIntervalRef.current = null
            }
          }
        }
      }, RECORDING_TIMINGS.FLIP_STEP_MS)
    },
    [backgroundColor, recordingStatus]
  )

  return {
    recordingStatus,
    recordedVideoUrl,
    startRecording,
    resetRecording,
  }
}
