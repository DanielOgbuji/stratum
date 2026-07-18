import * as React from "react"
import { ArrowsOutSimpleIcon } from "@phosphor-icons/react"
import { AIAssistantContainer } from "~/components/viewer/ai/ai-assistant-container"
import type { useDraggableResizable } from "~/hooks/viewer/use-draggable-resizable"
import type { useHomeViewer } from "~/hooks/viewer/use-home-viewer"

type UseHomeViewerReturn = ReturnType<typeof useHomeViewer>
type UseDraggableResizableReturn = ReturnType<typeof useDraggableResizable>

interface AiFloatingPanelProps {
  pdfDocument: UseHomeViewerReturn["pdfDocument"]
  currentPage: UseHomeViewerReturn["currentPage"]
  pageCount: UseHomeViewerReturn["pageCount"]
  outline: UseHomeViewerReturn["outline"]
  gotoPage: UseHomeViewerReturn["gotoPage"]
  setHighlight: UseHomeViewerReturn["setHighlight"]
  isAiOpen: UseHomeViewerReturn["isAiOpen"]
  closeAi: UseHomeViewerReturn["closeAi"]
  chat: UseHomeViewerReturn["chat"]
  aiLayout: UseDraggableResizableReturn
  contextSnippets: { page: number; text: string }[]
  onRemoveContextSnippet: (index: number) => void
  onRestoreContextSnippets?: (snippets: { page: number; text: string }[]) => void
}

export function AiFloatingPanel({
  pdfDocument,
  currentPage,
  pageCount,
  outline,
  gotoPage,
  setHighlight,
  isAiOpen,
  closeAi,
  chat,
  aiLayout,
  contextSnippets,
  onRemoveContextSnippet,
  onRestoreContextSnippets,
}: Readonly<AiFloatingPanelProps>) {
  if (!pdfDocument || !isAiOpen || !aiLayout.initialized || chat.steps.length > 0) {
    return null
  }

  return (
    <div
      style={{
        position: "absolute",
        left: aiLayout.position.x,
        top: aiLayout.position.y,
        width: aiLayout.size.width,
        height: aiLayout.size.height,
      }}
      className="z-30 flex flex-col border border-border bg-popover/85 backdrop-blur-xs shadow-2xl pointer-events-auto select-none overflow-hidden"
    >
      {/* Edge Resizers */}
      <button
        type="button"
        className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize z-40 hover:bg-foreground/10 transition-colors focus-visible:outline-none"
        onMouseDown={aiLayout.handleResizeStart("r")}
        onTouchStart={aiLayout.handleResizeStart("r")}
        aria-label="Resize horizontally"
      />
      <button
        type="button"
        className="absolute left-0 right-0 bottom-0 h-1 cursor-row-resize z-40 hover:bg-foreground/10 transition-colors focus-visible:outline-none"
        onMouseDown={aiLayout.handleResizeStart("b")}
        onTouchStart={aiLayout.handleResizeStart("b")}
        aria-label="Resize vertically"
      />
      <button
        type="button"
        className="absolute right-0 bottom-0 w-4 h-4 cursor-se-resize z-45 flex items-end justify-end p-0.5 text-muted-foreground opacity-50 focus-visible:outline-none"
        onMouseDown={aiLayout.handleResizeStart("se")}
        onTouchStart={aiLayout.handleResizeStart("se")}
        aria-label="Resize diagonally"
      >
        <ArrowsOutSimpleIcon className="h-3 w-3 rotate-90 sr-only" />
      </button>
      <AIAssistantContainer
        chat={chat}
        pdfDocument={pdfDocument}
        currentPage={currentPage}
        pageCount={pageCount}
        outline={outline}
        onPageSelect={gotoPage}
        onHighlightChange={setHighlight}
        isOpen={isAiOpen}
        onClose={closeAi}
        onDragStart={aiLayout.handleDragStart}
        onTouchStart={aiLayout.handleDragStart}
        contextSnippets={contextSnippets}
        onRemoveContextSnippet={onRemoveContextSnippet}
        onRestoreContextSnippets={onRestoreContextSnippets}
      />
    </div>
  )
}
