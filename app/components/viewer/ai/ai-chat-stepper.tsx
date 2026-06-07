import { CaretLeftIcon, CaretRightIcon, PauseIcon, PlayIcon, CircleNotchIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import type { Step } from "~/hooks/ai/use-ai-chat-state"
import { FormattedText } from "~/components/ui/formatted-text"
import { AudioHighlightText } from "~/components/viewer/ai/audio-highlight-text"

interface AIChatStepperProps {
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
}

export function AIChatStepper({
  steps,
  currentStepIndex,
  isAutoplayActive,
  autoplayProgress,
  onNextStep,
  onPrevStep,
  onToggleAutoplay,
  onExitStepper,
  isSpeakingLoading,
  speakingText = null,
  speakingCharIndex = null,
}: Readonly<AIChatStepperProps>) {
  return (
    <div className="flex flex-col border-t border-border bg-card">
      <div className="h-1 w-full overflow-hidden rounded-none bg-muted select-none">
        <div
          style={{ width: `${autoplayProgress}%` }}
          className="h-full bg-destructive transition-all duration-100 ease-out"
        />
      </div>

      <div className="max-h-40 overflow-y-auto border-b border-border bg-muted/20 p-3 text-xs leading-normal text-muted-foreground">
        <div className="mb-1 flex items-center justify-between text-[9px] font-semibold tracking-wider text-muted-foreground uppercase select-none">
          <div>
            Step {currentStepIndex + 1} of {steps.length} (Page{" "}
            {steps[currentStepIndex]?.page}):
          </div>
          {isSpeakingLoading && (
            <div className="flex items-center gap-1 text-[9px] text-primary lowercase tracking-normal font-mono animate-pulse">
              <CircleNotchIcon className="size-3 animate-spin" />
              loading voice...
            </div>
          )}
        </div>
        <AudioHighlightText
          content={steps[currentStepIndex]?.explanation ?? ""}
          speakingText={speakingText}
          speakingCharIndex={speakingCharIndex}
          className="italic"
        />
      </div>

      <div className="flex items-center gap-1.5 p-3">
        <Button
          variant="outline"
          size="sm"
          onClick={onPrevStep}
          disabled={currentStepIndex === 0}
          className="h-8 rounded-none text-xs flex-1 font-semibold"
        >
          <CaretLeftIcon className="mr-1 size-3.5" />
          Prev
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={onToggleAutoplay}
          className="h-8 flex-1 rounded-none bg-muted text-xs font-semibold text-foreground hover:bg-foreground/10"
        >
          {isAutoplayActive ? (
            <>
              <PauseIcon className="mr-1 size-3.5" />
              Pause
            </>
          ) : (
            <>
              <PlayIcon className="mr-1 size-3.5" />
              Autoplay
            </>
          )}
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={onNextStep}
          disabled={currentStepIndex === steps.length - 1}
          className="h-8 flex-1 rounded-none text-xs font-semibold"
        >
          Next
          <CaretRightIcon className="ml-1 size-3.5" />
        </Button>

        <Button
          variant="destructive"
          size="sm"
          onClick={onExitStepper}
          className="h-8 flex-1 rounded-none text-xs font-semibold"
        >
          Exit
        </Button>
      </div>
    </div>
  )
}
