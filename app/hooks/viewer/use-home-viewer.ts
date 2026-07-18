import * as React from "react"
import { useStratumViewer } from "~/hooks/use-stratum-viewer"
import { useViewerSession } from "~/hooks/use-viewer-session"
import type { HighlightRequest } from "~/hooks/viewer/engine/pdf-highlight"
import { useAiAssistantSession } from "~/hooks/ai/use-ai-assistant-session"

export function useHomeViewer() {
  const session = useViewerSession()
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const [highlight, setHighlight] = React.useState<HighlightRequest>(null)
  const [isAiOpen, setIsAiOpen] = React.useState(false)
  const [isSelectMode, setIsSelectMode] = React.useState(false)
  const lastToolbarPositionRef = React.useRef<"top" | "bottom">("bottom")

  const viewer = useStratumViewer(
    containerRef,
    session.pdfSource,
    session.options,
    highlight,
  )

  const chat = useAiAssistantSession({
    pdfDocument: viewer.pdfDocument,
    currentPage: viewer.currentPage,
    pageCount: viewer.pageCount,
    outline: viewer.outline,
    onPageSelect: viewer.gotoPage,
    isOpen: isAiOpen,
    onHighlightChange: setHighlight,
    searchDocument: viewer.aiSearchDocument,
  })

  React.useEffect(() => {
    if (
      session.options.controlsPosition === "top" ||
      session.options.controlsPosition === "bottom"
    ) {
      lastToolbarPositionRef.current = session.options.controlsPosition
    }
  }, [session.options.controlsPosition])

  React.useEffect(() => {
    const element = containerRef.current
    if (!element || !viewer.isReady) return

    const resizeObserver = new ResizeObserver(() => {
      viewer.forceRedraw()
    })

    resizeObserver.observe(element)
    return () => {
      resizeObserver.disconnect()
    }
  }, [viewer, viewer.isReady, viewer.forceRedraw])

  const closeDocument = React.useCallback(() => {
    chat.exitStepper()
    session.closeDocument()
  }, [chat, session])

  const closeSettings = React.useCallback(() => {
    session.setSettingsOpen(false)
  }, [session])

  const toggleAi = React.useCallback(() => {
    chat.exitStepper()
    setIsAiOpen((open) => !open)
  }, [chat])

  const closeAi = React.useCallback(() => {
    setIsAiOpen(false)
  }, [])

  const toggleSelectMode = React.useCallback(() => {
    setIsSelectMode((prev) => !prev)
  }, [])

  const { updateOptions } = session
  const viewerTypeRef = React.useRef(session.options.viewerType)
  const prevIsSelectModeRef = React.useRef(isSelectMode)

  React.useEffect(() => {
    const wasSelectMode = prevIsSelectModeRef.current
    prevIsSelectModeRef.current = isSelectMode

    // Just entered select mode → snapshot current type, switch to slider
    if (isSelectMode && !wasSelectMode) {
      viewerTypeRef.current = session.options.viewerType
      updateOptions({ viewerType: "slider" })
      return
    }

    // Just exited select mode → clear selection, restore if viewer is still slider
    if (!isSelectMode && wasSelectMode) {
      document.getSelection()?.removeAllRanges()
      if (session.options.viewerType === "slider") {
        updateOptions({ viewerType: viewerTypeRef.current })
      }
      return
    }

    // Externally changed viewer type while select mode active → exit select mode
    if (isSelectMode && session.options.viewerType !== "slider") {
      setIsSelectMode(false)
    }
  }, [isSelectMode, session.options.viewerType, updateOptions])

  const showToolbar = React.useCallback(() => {
    session.updateOptions({
      controlsPosition: lastToolbarPositionRef.current,
    })
  }, [session])

  return {
    ...session,
    ...viewer,
    containerRef,
    isAiOpen,
    toggleAi,
    closeAi,
    setHighlight,
    isSelectMode,
    toggleSelectMode,
    isToolbarHidden: session.options.controlsPosition === "hidden",
    showToolbar,
    closeSettings,
    closeDocument,
    chat,
  }
}
