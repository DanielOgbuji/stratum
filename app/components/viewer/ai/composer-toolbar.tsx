import { MicrophoneIcon, MicrophoneSlashIcon, PaperPlaneRightIcon, StopIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"
import { GEMINI_MODELS } from "~/lib/ai/gemini-client"

interface ComposerToolbarProps {
  activeModelName: string
  onModelChange: (model: string) => void
  isVoiceSupported: boolean
  isListening: boolean
  isLoading: boolean
  canSend: boolean
  disabled: boolean
  onToggleListening: () => void
  onAbort: () => void
}

export function ComposerToolbar({
  activeModelName,
  onModelChange,
  isVoiceSupported,
  isListening,
  isLoading,
  canSend,
  disabled,
  onToggleListening,
  onAbort,
}: Readonly<ComposerToolbarProps>) {
  return (
    <div className="flex items-center justify-between gap-1.5 w-full">
      <Select value={activeModelName} onValueChange={onModelChange}>
        <SelectTrigger className="h-9 min-w-36 max-w-50 rounded-none border border-input bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground capitalize outline-none transition-colors">
          <SelectValue placeholder="Select model" />
        </SelectTrigger>
        <SelectContent position="popper" align="start">
          {GEMINI_MODELS.map((m) => {
            const name = m.replace("models/", "").replace(":generateContent", "")
            return (
              <SelectItem key={m} value={name} className="capitalize">
                {name}
              </SelectItem>
            )
          })}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-1.5">
        {isVoiceSupported && (
          <Button
            type="button"
            variant={isListening ? "destructive" : "outline"}
            size="icon"
            disabled={disabled}
            className="h-9 w-9 rounded-none border-border shadow-sm"
            onClick={onToggleListening}
            title={isListening ? "Stop recording" : "Ask with Voice"}
          >
            {isListening ? (
              <MicrophoneSlashIcon className="size-4 animate-bounce" />
            ) : (
              <MicrophoneIcon className="size-4" />
            )}
          </Button>
        )}
        {isLoading ? (
          <Button
            type="button"
            size="icon"
            variant="destructive"
            onClick={onAbort}
            className="h-9 w-9 rounded-none shadow-sm"
          >
            <StopIcon className="size-4" />
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            disabled={!canSend}
            className="h-9 w-9 rounded-none bg-primary text-primary-foreground shadow-sm"
          >
            <PaperPlaneRightIcon className="size-4" />
          </Button>
        )}
      </div>
    </div>
  )
}
