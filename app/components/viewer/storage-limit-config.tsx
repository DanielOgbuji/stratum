import * as React from "react"
import { motion } from "motion/react"
import { Slider } from "~/components/ui/slider"
import { Input } from "~/components/ui/input"
import { Button } from "~/components/ui/button"
import { Alert, AlertTitle, AlertDescription } from "~/components/ui/alert"
import { cn } from "~/lib/utils"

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

export function StorageLimitConfig({ valueMb, onChange, showHint, className }: StorageLimitConfigProps) {
  const [mode, setMode] = React.useState<"preset" | "custom">(() => {
    return PRESETS_GB.some(p => gbToMb(p) === valueMb) ? "preset" : "custom"
  })

  const currentGb = mbToGb(valueMb)
  const sliderValue = Math.round(Math.min(currentGb, MAX_GB))
  const [inputRaw, setInputRaw] = React.useState(() => sliderValue.toString())

  // eslint-disable react-hooks/set-state-in-effect -- syncs input field when external slider value changes
  React.useEffect(() => {
    setInputRaw(sliderValue.toString())
  }, [sliderValue])
  // eslint-enable react-hooks/set-state-in-effect

  const handlePresetClick = React.useCallback((gb: number) => {
    setMode("preset")
    setInputRaw("")
    onChange(gbToMb(gb))
  }, [onChange])

  const handleCustomSelect = React.useCallback(() => {
    setMode("custom")
    if (PRESETS_GB.some(p => gbToMb(p) === valueMb)) {
      onChange(gbToMb(5))
    }
  }, [onChange, valueMb])

  const handleSliderChange = React.useCallback(([v]: number[]) => {
    onChange(gbToMb(v))
  }, [onChange])

  const inputError = inputRaw !== "" && parseInt(inputRaw, 10) > MAX_GB

  const handleInputChange = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    setInputRaw(raw)
    if (raw === "") return
    const val = parseInt(raw, 10)
    if (!isNaN(val) && val >= 1 && val <= MAX_GB) {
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
        <motion.div layout className="flex gap-2 items-stretch overflow-hidden" transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
          {PRESETS_GB.map((gb) => (
            <Button
              key={gb}
              type="button"
              variant={mode === "preset" && valueMb === gbToMb(gb) ? "outline" : "ghost"}
              onClick={() => handlePresetClick(gb)}
              className="flex-1"
            >
              {gb} GB
            </Button>
          ))}
          <motion.div layout key={mode === "custom" ? "input" : "button"} className="flex-1 overflow-hidden">
            {mode === "custom" ? (
              <div className={cn("flex items-center border h-full transition-colors", inputError ? "border-destructive" : "border-input")}>
                <Input
                  type="number"
                  autoFocus
                  min={1}
                  max={MAX_GB}
                  value={inputRaw}
                  onChange={handleInputChange}
                  className="h-8 w-auto text-center text-xs font-medium rounded-none border-0 bg-transparent shadow-none dark:bg-transparent px-1 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:m-0 [&::-webkit-outer-spin-button]:m-0 [appearance:textfield]"
                />
                <span className="px-2 text-xs text-muted-foreground font-medium shrink-0">GB</span>
              </div>
            ) : (
              <Button
                type="button"
                variant="ghost"
                onClick={handleCustomSelect}
                className="w-full"
              >
                Custom
              </Button>
            )}
          </motion.div>
        </motion.div>
        {inputError && (
          <p className="text-xs text-destructive">Must be 15 GB or less</p>
        )}
      </div>

      {mode === "custom" && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col gap-1.5"
        >
          <Slider
            value={[sliderValue]}
            min={1}
            max={MAX_GB}
            step={1}
            onValueChange={handleSliderChange}
          />
          <div className="relative h-2.5 mx-1.5">
            {Array.from({ length: MAX_GB }, (_, i) => (
              <div
                key={i}
                className="absolute top-0 w-0 border-l-2 ml-[-0.5px] border-border h-1"
                style={{ left: `${(i / (MAX_GB - 1)) * 100}%` }}
              />
            ))}
          </div>
        </motion.div>
      )}

      {showHint && (
        <Alert>
          <AlertTitle>No pressure</AlertTitle>
          <AlertDescription>You can change the limit later in the library.</AlertDescription>
        </Alert>
      )}
    </div>
  )
}
