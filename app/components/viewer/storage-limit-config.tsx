import * as React from "react"
import { motion } from "motion/react"
import { Slider } from "~/components/ui/slider"
import { Input } from "~/components/ui/input"
import { Button } from "~/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group"
import { Tooltip, TooltipTrigger, TooltipContent } from "~/components/ui/tooltip"
import { Alert, AlertTitle, AlertDescription } from "~/components/ui/alert"
import { SliderNotches } from "~/components/viewer/settings-controls"
import { cn } from "~/lib/utils"
import { SlidersHorizontalIcon } from "@phosphor-icons/react"

const PRESETS_GB = [5, 10, 15] as const
const MAX_GB = 15

const PRESET_LABELS: Record<number, { label: string; desc: string }> = {
  5: { label: "Default", desc: "Recommended" },
  10: { label: "Large", desc: "For the avid reader" },
  15: { label: "Max", desc: "For the bookworm" },
}

interface StorageLimitConfigProps {
  valueMb: number
  onChange: (mb: number) => void
  showHint?: boolean
  className?: string
}

function gbToMb(gb: number) { return gb * 1024 }
function mbToGb(mb: number) { return mb / 1024 }

export function StorageLimitConfig({ valueMb, onChange, showHint, className }: Readonly<StorageLimitConfigProps>) {
  const [mode, setMode] = React.useState<"preset" | "custom">(() => {
    return PRESETS_GB.some(p => gbToMb(p) === valueMb) ? "preset" : "custom"
  })
  const internalChangeRef = React.useRef(false)

  React.useEffect(() => {
    if (internalChangeRef.current) {
      internalChangeRef.current = false
      return
    }
    const matchesPreset = PRESETS_GB.some(p => gbToMb(p) === valueMb)
    setMode(matchesPreset ? "preset" : "custom")
  }, [valueMb])

  const currentGb = mbToGb(valueMb)
  const sliderValue = Math.round(Math.min(currentGb, MAX_GB))
  const [isTyping, setIsTyping] = React.useState(false)
  const [inputRaw, setInputRaw] = React.useState(() => sliderValue.toString())

  const effectiveInputRaw = isTyping ? inputRaw : sliderValue.toString()

  const handleCustomSelect = React.useCallback(() => {
    internalChangeRef.current = true
    setMode("custom")
  }, [])

  const handleSliderChange = React.useCallback(([v]: number[]) => {
    internalChangeRef.current = true
    onChange(gbToMb(v))
  }, [onChange])

  const inputError = effectiveInputRaw !== "" && Number.parseInt(effectiveInputRaw, 10) > MAX_GB

  const handleInputChange = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    setIsTyping(true)
    setInputRaw(raw)
    if (raw === "") return
    const val = Number.parseInt(raw, 10)
    if (!Number.isNaN(val) && val >= 1 && val <= MAX_GB) {
      internalChangeRef.current = true
      onChange(gbToMb(val))
    }
  }, [onChange])

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {mode === "preset" && PRESETS_GB.some(p => gbToMb(p) === valueMb) && (
        <motion.p
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="text-xs text-muted-foreground text-pretty mt-1.5"
        >
          <span className="font-medium text-foreground">{PRESET_LABELS[mbToGb(valueMb)].label}</span>
          {" — "}<span className="italic text-sidebar-primary">{PRESET_LABELS[mbToGb(valueMb)].desc}</span>
        </motion.p>
      )}
      <div className="flex flex-col gap-1.5">
        <motion.div layout className="flex items-stretch gap-2 overflow-hidden" transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
          <ToggleGroup
            type="single"
            variant="outline"
            spacing={0}
            className="w-full"
            value={mode === "preset" && PRESETS_GB.some(p => gbToMb(p) === valueMb) ? String(mbToGb(valueMb)) : ""}
            onValueChange={(val) => {
              if (!val) return
              internalChangeRef.current = true
              const gb = Number.parseInt(val, 10)
              setMode("preset")
              setIsTyping(false)
              setInputRaw("")
              onChange(gbToMb(gb))
            }}
          >
            {PRESETS_GB.map((gb) => (
              <ToggleGroupItem key={gb} value={String(gb)} className="flex-1">
                {gb} GB
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {mode !== "custom" && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={handleCustomSelect}
                >
                  <SlidersHorizontalIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Custom limit</TooltipContent>
            </Tooltip>
          )}
        </motion.div>

        {mode === "custom" && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-start gap-3 mt-2"
          >
            <div className="flex-1">
              <Slider
                value={[sliderValue]}
                min={1}
                max={MAX_GB}
                step={1}
                onValueChange={handleSliderChange}
              />
              <SliderNotches count={15} className="mt-3" />
            </div>
            <div className={cn("flex items-center border h-6 shrink-0 transition-colors", inputError ? "border-destructive" : "border-input")}>
              <Input
                type="number"
                autoFocus
                min={1}
                max={MAX_GB}
                value={effectiveInputRaw}
                onChange={handleInputChange}
                className="h-full w-10 text-center text-xs font-medium rounded-none border-0 shadow-none px-1 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:m-0 [&::-webkit-outer-spin-button]:m-0 [appearance:textfield]"
              />
              <span className="h-full flex items-center px-2 text-xs text-muted-foreground font-medium shrink-0">GB</span>
            </div>
          </motion.div>
        )}

        {inputError && (
          <p className="text-xs text-destructive">Must be 15 GB or less</p>
        )}
      </div>

      {showHint && (
        <Alert>
          <AlertTitle>No pressure</AlertTitle>
          <AlertDescription>You can change the limit later in the library settings.</AlertDescription>
        </Alert>
      )}
    </div>
  )
}
