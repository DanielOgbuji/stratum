import * as React from "react"
import { CaretLeftIcon, CaretRightIcon, PauseIcon, PlayIcon, CircleNotchIcon, XIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import type { Step } from "~/hooks/ai/use-ai-chat-state"
import { AudioHighlightText } from "~/components/viewer/ai/audio-highlight-text"
import { useDraggable } from "~/hooks/ai/use-draggable"
import { useFloatingPosition } from "~/hooks/ai/use-floating-position"

interface FloatingStepperProps {
  steps: Step[]
  currentStepIndex: number
  isAutoplayActive: boolean
  autoplayProgress: number
  onNextStep: () => void
  onPrevStep: () => void
  onToggleAutoplay: () => void
  onExitStepper: () => void
  isSpeakingLoading?: boolean
  speakingText?: string | null
  speakingCharIndex?: number | null
  coords: { left: number; top: number; width: number; height: number } | null
  onNavigateToStep?: () => void
}

export function FloatingStepper({
  steps,
  currentStepIndex,
  isAutoplayActive,
  autoplayProgress,
  onNextStep,
  onPrevStep,
  onToggleAutoplay,
  onExitStepper,
  isSpeakingLoading = false,
  speakingText = null,
  speakingCharIndex = null,
  coords,
  onNavigateToStep,
}: Readonly<FloatingStepperProps>) {
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const [elementHeight, setElementHeight] = React.useState<number>(180)
  const [elementWidth, setElementWidth] = React.useState<number>(320)
  const position = useFloatingPosition({ coords, elementHeight, elementWidth })

  React.useEffect(() => {
    const element = containerRef.current
    if (!element) return
    const resizeObserver = new ResizeObserver(() => {
      setElementHeight(element.offsetHeight || 180)
      setElementWidth(element.offsetWidth || 320)
    })
    resizeObserver.observe(element)
    return () => resizeObserver.disconnect()
  }, [position])

  const textScrollRef = React.useRef<HTMLDivElement | null>(null)

  React.useEffect(() => {
    if (!speakingText || speakingCharIndex === null) return
    const active = textScrollRef.current?.querySelector<HTMLElement>(".font-semibold")
    active?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [speakingText, speakingCharIndex])

  const { dragOffset, isDragging, handleMouseDown, handleTouchStart } = useDraggable()

  if (!coords || !position) {
    if (steps.length > 0 && onNavigateToStep) {
      return (
        <div className="fixed top-11.5 left-0 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          <Button variant="default" size="icon-lg" onClick={onNavigateToStep}
            className="border-none shadow-lg bg-popover/95 backdrop-blur-md"
            title="Restore stepper">
            <img src="/icons/quester.svg" alt="Quester" className="size-5" />
          </Button>
        </div>
      )
    }
    return null
  }

  return (
    <div ref={containerRef}
      style={{
        position: "fixed", left: `${position.left}px`, top: `${position.top}px`,
        width: "320px",
        transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`,
        transition: isDragging ? "none" : "transform 500ms cubic-bezier(0.16, 1, 0.3, 1), left 300ms ease, top 300ms ease",
      }}
      className="z-40 flex flex-col border border-border bg-popover/95 backdrop-blur-md shadow-2xl rounded-none select-none animate-in fade-in zoom-in-95"
    >
      <div
        style={{ left: `${position.arrowLeft}%` }}
        className={`absolute w-3 h-3 bg-inherit dark:bg-muted border-l border-t border-border transform rotate-45 pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] z-20 ${
          position.placement === "bottom"
            ? "-top-1.5 border-r-0 border-b-0"
            : "-bottom-1.5 border-l-0 border-t-0 border-r border-b"
        }`}
      />

      <div onMouseDown={handleMouseDown} onTouchStart={handleTouchStart}
        className="flex items-center justify-between border-b border-border bg-muted/30 p-2.5 shrink-0 z-10 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center justify-between gap-2.5 pl-1">
          <img src="/icons/quester.svg" alt="Quester" className="size-4" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-px">
            Step {currentStepIndex + 1} of {steps.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {isSpeakingLoading && (
            <div className="flex items-center gap-1 text-[9px] text-primary lowercase tracking-normal font-mono animate-pulse">
              <CircleNotchIcon className="size-3 animate-spin" />
              voice...
            </div>
          )}
          <Button size="icon-xs" variant="destructive" onClick={onExitStepper}
            className="cursor-pointer" title="Exit stepper">
            <XIcon />
          </Button>
        </div>
      </div>

      <div key={currentStepIndex} ref={textScrollRef}
        className="max-h-36 overflow-y-auto p-3 text-[11px] leading-relaxed text-foreground bg-popover/50 z-10 scrollbar-thin scrollbar-thumb-muted"
      >
        <AudioHighlightText content={steps[currentStepIndex]?.explanation ?? ""}
          speakingText={speakingText} speakingCharIndex={speakingCharIndex}
          className="font-normal text-muted-foreground"
        />
      </div>

      <div className="h-0.5 w-full overflow-hidden rounded-none bg-muted/20 select-none shrink-0 z-10">
        <div style={{ width: `${autoplayProgress}%` }}
          className="h-full bg-destructive transition-all duration-100 ease-out"
        />
      </div>

      <div className="flex items-center gap-1.5 border-t border-border bg-muted/10 p-2 shrink-0 z-10">
        <Button variant="outline" size="sm" onClick={onPrevStep}
          disabled={currentStepIndex === 0}
          className="h-7 rounded-none text-[10px] flex-1 font-bold border-border"
        >
          <CaretLeftIcon className="mr-0.5 size-3" /> Prev
        </Button>
        <Button variant="default" size="sm" onClick={onToggleAutoplay}
          className="h-7 flex-1 rounded-none text-[10px] font-bold border border-primary"
        >
          {isAutoplayActive ? (
            <><PauseIcon className="mr-0.5 size-3" /> Pause</>
          ) : (
            <><PlayIcon className="mr-0.5 size-3" /> Auto</>
          )}
        </Button>
        <Button variant="outline" size="sm" onClick={onNextStep}
          disabled={currentStepIndex === steps.length - 1}
          className="h-7 flex-1 rounded-none text-[10px] font-bold border-border"
        >
          Next <CaretRightIcon className="ml-0.5 size-3" />
        </Button>
      </div>
    </div>
  )
}
