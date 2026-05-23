import { useState, useCallback, useEffect, useRef } from "react"
import type { RecordingStatus, StratumAppInstance } from "./use-stratum-viewer"

/**
 * Custom hook to isolate and manage MediaRecorder WebM/MP4 canvas capturing
 * for the Stratum 3D Flipbook Viewer.
 */
export function useViewerRecorder(backgroundColor: string) {
  const [recordingStatus, setRecordingStatus] = useState<RecordingStatus>("idle")
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null)

  const activeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const activeRecorderRef = useRef<MediaRecorder | null>(null)

  // Cleanup timers and active recording on unmount
  const cleanupRecorder = useCallback(() => {
    if (activeIntervalRef.current) {
      clearInterval(activeIntervalRef.current)
      activeIntervalRef.current = null
    }
    if (activeRecorderRef.current && activeRecorderRef.current.state !== "inactive") {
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

  const startRecording = useCallback((appInstance: StratumAppInstance | null) => {
    if (!appInstance || !appInstance.viewer || !appInstance.viewer.stage || recordingStatus !== "idle") {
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
    const oldMaterial = ground.material
    const oldShadowMaterial = ground.shadowMaterial

    // Temporarily replace ground texture material for clear recording backdrop
    const THREE = window.THREE
    if (THREE) {
      ground.shadowMaterial = ground.material
      ground.material = ground.oldMaterial
      const mats = ground.material as { color: unknown }[]
      if (Array.isArray(mats) && mats[4]) {
        mats[4].color = new THREE.Color(backgroundColor)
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
      const blob = new Blob(chunks, { type: selectedMime || "video/webm" })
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
    const flipStep = 200
    let stagePhase: "preparing" | "recording" | "stopping" = "preparing"

    activeIntervalRef.current = setInterval(() => {
      if (timeSpent < 2000) {
        appInstance.next()
      } else if (timeSpent < 3000) {
        // Pause
      } else if (timeSpent < 4000) {
        appInstance.next()
      } else if (timeSpent < 5000) {
        appInstance.end()
      } else if (timeSpent < 7000) {
        appInstance.prev()
      } else if (timeSpent < 8000) {
        appInstance.start()
      }

      timeSpent += flipStep

      if (timeSpent > 10000) {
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
    }, flipStep)
  }, [backgroundColor, recordingStatus])

  return {
    recordingStatus,
    recordedVideoUrl,
    startRecording,
    resetRecording,
  }
}
