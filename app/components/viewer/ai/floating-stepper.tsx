import * as React from "react"
import { CaretLeftIcon, CaretRightIcon, PauseIcon, PlayIcon, CircleNotchIcon, XIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import { Badge } from "~/components/ui/badge"
import type { Step } from "~/hooks/ai/use-ai-chat-state"
import { AudioHighlightText } from "~/components/viewer/ai/audio-highlight-text"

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
}: Readonly<FloatingStepperProps>) {
  const [position, setPosition] = React.useState<{ left: number; top: number; placement: "top" | "bottom"; arrowLeft: number } | null>(null)
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const [elementHeight, setElementHeight] = React.useState<number>(180)
  const [elementWidth, setElementWidth] = React.useState<number>(320)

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

  /* eslint-disable react-hooks/set-state-in-effect -- computes position using window dimensions and ResizeObserver state; not pure derivation */
  React.useEffect(() => {
    if (!coords) {
      setPosition(null)
      return
    }

    const stepperHeight = elementHeight
    const stepperWidth = elementWidth
    const spacing = 14
    const screenHeight = window.innerHeight
    const screenWidth = window.innerWidth
    
    // Position below highlight first
    let targetTop = coords.top + coords.height + spacing
    let placement: "top" | "bottom" = "bottom"
    
    // Flip above highlight if it overflows viewport bottom
    if (targetTop + stepperHeight > screenHeight) {
      targetTop = coords.top - stepperHeight - spacing
      placement = "top"
    }

    // Keep top within safe boundaries
    targetTop = Math.max(12, Math.min(targetTop, screenHeight - stepperHeight - 12))

    // Center horizontally relative to highlight
    let targetLeft = coords.left + coords.width / 2 - stepperWidth / 2
    
    // Clamp left within safe boundaries
    targetLeft = Math.max(12, Math.min(targetLeft, screenWidth - stepperWidth - 12))

    // Calculate Arrow pointer horizontal alignment relative to highlight center
    const highlightCenter = coords.left + coords.width / 2
    const relativeArrowLeft = highlightCenter - targetLeft
    const arrowLeftPercentage = Math.max(16, Math.min((relativeArrowLeft / stepperWidth) * 100, 84))

    setPosition({ left: targetLeft, top: targetTop, placement, arrowLeft: arrowLeftPercentage })
  }, [coords, elementHeight, elementWidth])
  /* eslint-enable react-hooks/set-state-in-effect */

  const textScrollRef = React.useRef<HTMLDivElement | null>(null)

  React.useEffect(() => {
    if (!speakingText || speakingCharIndex === null) return
    const active = textScrollRef.current?.querySelector<HTMLElement>(".font-semibold")
    active?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [speakingText, speakingCharIndex])

  const [dragOffset, setDragOffset] = React.useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = React.useState(false)
  const dragStartRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 })

  const handleMouseDown = React.useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    setIsDragging(true)
    dragStartRef.current = { x: e.clientX - dragOffset.x, y: e.clientY - dragOffset.y }
  }, [dragOffset])

  const handleTouchStart = React.useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0]
    if (!touch) return
    setIsDragging(true)
    dragStartRef.current = { x: touch.clientX - dragOffset.x, y: touch.clientY - dragOffset.y }
  }, [dragOffset])

  React.useEffect(() => {
    if (!isDragging) return

    const handleMouseMove = (e: MouseEvent) => {
      setDragOffset({
        x: e.clientX - dragStartRef.current.x,
        y: e.clientY - dragStartRef.current.y,
      })
    }

    const handleMouseUp = () => {
      setIsDragging(false)
      setDragOffset({ x: 0, y: 0 })
    }

    window.addEventListener("mousemove", handleMouseMove)
    window.addEventListener("mouseup", handleMouseUp)
    return () => {
      window.removeEventListener("mousemove", handleMouseMove)
      window.removeEventListener("mouseup", handleMouseUp)
    }
  }, [isDragging])

  React.useEffect(() => {
    if (!isDragging) return

    const handleTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0]
      if (!touch) return
      setDragOffset({
        x: touch.clientX - dragStartRef.current.x,
        y: touch.clientY - dragStartRef.current.y,
      })
    }

    const handleTouchEnd = () => {
      setIsDragging(false)
      setDragOffset({ x: 0, y: 0 })
    }

    window.addEventListener("touchmove", handleTouchMove, { passive: true })
    window.addEventListener("touchend", handleTouchEnd)
    return () => {
      window.removeEventListener("touchmove", handleTouchMove)
      window.removeEventListener("touchend", handleTouchEnd)
    }
  }, [isDragging])

  if (!coords || !position) return null

  return (
    <div
      ref={containerRef}
      style={{
        position: "fixed",
        left: `${position.left}px`,
        top: `${position.top}px`,
        width: "320px",
        transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`,
        transition: isDragging ? "none" : "transform 500ms cubic-bezier(0.16, 1, 0.3, 1), left 300ms ease, top 300ms ease",
      }}
      className="z-40 flex flex-col border border-border bg-popover/95 backdrop-blur-md shadow-2xl rounded-none select-none animate-in fade-in zoom-in-95"
    >
      {/* Dynamic Arrow Pointer pointing towards the highlight */}
      <div
        style={{ left: `${position.arrowLeft}%` }}
        className={`absolute w-3 h-3 bg-inherit dark:bg-muted border-l border-t border-border transform rotate-45 pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] z-20 ${
          position.placement === "bottom"
            ? "-top-1.5 border-r-0 border-b-0"
            : "-bottom-1.5 border-l-0 border-t-0 border-r border-b"
        }`}
      />

      {/* Header and Step Info */}
      <div
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
        className="flex items-center justify-between border-b border-border bg-muted/30 p-2.5 shrink-0 z-10 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center justify-between gap-2.5 pl-1">
          <img src="/icons/quester.svg" alt="Quester" className="size-4" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-px">
            Step {currentStepIndex + 1} of {steps.length}
          </span>
          <Badge variant="secondary" className="text-[10px] font-mono italic">
            p. {steps[currentStepIndex]?.page}
          </Badge>
        </div>
        
        <div className="flex items-center gap-2">
          {isSpeakingLoading && (
            <div className="flex items-center gap-1 text-[9px] text-primary lowercase tracking-normal font-mono animate-pulse">
              <CircleNotchIcon className="size-3 animate-spin" />
              voice...
            </div>
          )}
          <Button
            size="icon-xs"
            variant="destructive"
            onClick={onExitStepper}
            className="cursor-pointer"
            title="Exit stepper"
          >
            <XIcon />
          </Button>
        </div>
      </div>

      {/* Explanation Text */}
      <div key={currentStepIndex} ref={textScrollRef} className="max-h-36 overflow-y-auto p-3 text-[11px] leading-relaxed text-foreground bg-popover/50 z-10 scrollbar-thin scrollbar-thumb-muted">
        <AudioHighlightText
          content={steps[currentStepIndex]?.explanation ?? ""}
          speakingText={speakingText}
          speakingCharIndex={speakingCharIndex}
          className="font-normal text-muted-foreground"
        />
      </div>

      {/* Autoplay progress bar inside the step (underneath the text, before footer) */}
      <div className="h-0.5 w-full overflow-hidden rounded-none bg-muted/20 select-none shrink-0 z-10">
        <div
          style={{ width: `${autoplayProgress}%` }}
          className="h-full bg-destructive transition-all duration-100 ease-out"
        />
      </div>

      {/* Controls Footer */}
      <div className="flex items-center gap-1.5 border-t border-border bg-muted/10 p-2 shrink-0 z-10">
        <Button
          variant="outline"
          size="sm"
          onClick={onPrevStep}
          disabled={currentStepIndex === 0}
          className="h-7 rounded-none text-[10px] flex-1 font-bold border-border"
        >
          <CaretLeftIcon className="mr-0.5 size-3" />
          Prev
        </Button>

        <Button
          variant="default"
          size="sm"
          onClick={onToggleAutoplay}
          className="h-7 flex-1 rounded-none text-[10px] font-bold border border-primary"
        >
          {isAutoplayActive ? (
            <>
              <PauseIcon className="mr-0.5 size-3" />
              Pause
            </>
          ) : (
            <>
              <PlayIcon className="mr-0.5 size-3" />
              Auto
            </>
          )}
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={onNextStep}
          disabled={currentStepIndex === steps.length - 1}
          className="h-7 flex-1 rounded-none text-[10px] font-bold border-border"
        >
          Next
          <CaretRightIcon className="ml-0.5 size-3" />
        </Button>
      </div>
    </div>
  )
}
