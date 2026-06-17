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
  const lastToolbarPositionRef = React.useRef<"top" | "bottom">("bottom")

  const viewer = useStratumViewer(
    containerRef,
    session.pdfSource,
    session.options,
    highlight,
    session.pendingFileHandleRef,
    session.libraryFolderHandle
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
  }, [viewer.isReady, viewer.forceRedraw])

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
    isToolbarHidden: session.options.controlsPosition === "hidden",
    showToolbar,
    closeSettings,
    closeDocument,
    chat,
  }
}
