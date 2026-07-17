import * as React from "react"
import { motion } from "motion/react"
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "~/components/ui/card"
import { Button } from "~/components/ui/button"
import { CheckIcon, ArrowRightIcon, QuotesIcon } from "@phosphor-icons/react"
import { StorageLimitConfig } from "./storage-limit-config"

const DEFAULT_LIMIT_MB = 5120

interface OnboardingWizardProps {
  onComplete: (name: string, limitMb: number) => void
  onNameChange: (name: string) => void
  onStepChange?: (step: number) => void
}

export function OnboardingWizard({ onComplete, onNameChange, onStepChange }: Readonly<OnboardingWizardProps>) {
  const [step, setStep] = React.useState(0)
  const [limitMb, setLimitMb] = React.useState(DEFAULT_LIMIT_MB)
  const [name, setName] = React.useState("")

  const handleGetStarted = React.useCallback(() => {
    setStep(1)
    onStepChange?.(1)
  }, [onStepChange])

  const handleContinue = React.useCallback(() => {
    setStep(2)
    onStepChange?.(2)
  }, [onStepChange])

  const handleNameChange = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.slice(0, 15)
    const val = raw.charAt(0).toUpperCase() + raw.slice(1)
    setName(val)
    onNameChange(val)
  }, [onNameChange])

  const handleSave = React.useCallback(() => {
    const capitalized = name.charAt(0).toUpperCase() + name.slice(1)
    onComplete(capitalized, limitMb)
  }, [name, limitMb, onComplete])

  const handleKeyDown = React.useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && name.trim()) {
      handleSave()
    }
  }, [name, handleSave])

  let limitCardAnimate: { opacity: number; x?: number | string; y: number; rotate: number; zIndex: number }
  if (step === 0) {
    limitCardAnimate = { opacity: 1, y: 0, rotate: 5, zIndex: 2 }
  } else if (step === 1) {
    limitCardAnimate = { opacity: 1, x: 0, y: 0, rotate: 0, zIndex: 3 }
  } else {
    limitCardAnimate = { opacity: 0, x: "-110%", y: 0, rotate: 0, zIndex: 1 }
  }

  let nameCardAnimate: { opacity: number; x?: number | string; y: number; rotate: number; zIndex: number }
  if (step === 0) {
    nameCardAnimate = { opacity: 1, y: 5, rotate: 10, zIndex: 1 }
  } else if (step === 1) {
    nameCardAnimate = { opacity: 1, y: 0, rotate: 5, zIndex: 2 }
  } else {
    nameCardAnimate = { opacity: 1, x: 0, y: 0, rotate: 0, zIndex: 3 }
  }

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-10">
      <div className="relative w-full min-h-85" style={{ perspective: "800px" }}>
        {/* ── Quote card (step 0) ── */}
        <motion.div
          className="absolute inset-0"
          animate={
            step === 0
              ? { opacity: 1, x: 0, rotate: 0, zIndex: 3 }
              : { opacity: 0, x: "110%", rotate: 0, zIndex: 1 }
          }
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          style={{ pointerEvents: step === 0 ? "auto" : "none" }}
        >
          <Card className="w-full border-border/40 gap-2 shadow-md">
            <CardHeader className="pb-0">
              <CardTitle className="sr-only">Welcome</CardTitle>
              <QuotesIcon className="size-10 p-1 text-sidebar-primary" />
            </CardHeader>
            <CardContent className="pt-0 pb-2">
              <p className="text-2xl/relaxed font-heading text-foreground/85 text-balance text-center">
                A reader lives a thousand lives before he dies. The man who never reads lives only one.
              </p>
              <p className="mt-5 text-sm text-muted-foreground italic text-center">— George R.R. Martin</p>
            </CardContent>
            <div className="px-4 flex justify-end">
              <Button
                onClick={handleGetStarted}
                size="icon"
                className="size-10 rounded-full hover:scale-110 transition-transform duration-200"
              >
                <ArrowRightIcon className="size-6" />
              </Button>
            </div>
          </Card>
        </motion.div>

        {/* ── Limit card (step 1) ── */}
        <motion.div
          className="w-full"
          animate={limitCardAnimate}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          style={{ pointerEvents: step === 1 ? "auto" : "none", position: "relative" }}
        >
          <Card className="w-full border-border/40 shadow-md">
            <CardHeader>
              <CardTitle className="font-heading text-sm font-medium">Storage limit</CardTitle>
              <CardDescription className="text-xs text-pretty">
                Choose how much space your documents can use
              </CardDescription>
            </CardHeader>
            <CardContent>
              <StorageLimitConfig valueMb={limitMb} onChange={setLimitMb} showHint />
            </CardContent>
            <CardFooter className="w-full">
              <Button onClick={handleContinue} className="w-full rounded-none gap-1.5">
                <CheckIcon className="size-4" />
                Continue
              </Button>
            </CardFooter>
          </Card>
        </motion.div>

        {/* ── Name card (step 2) ── */}
        <motion.div
          className="absolute inset-0"
          animate={nameCardAnimate}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          style={{ pointerEvents: step === 2 ? "auto" : "none" }}
        >
          <Card className="w-full border-border/40 shadow-md">
            <CardHeader>
              <CardTitle className="font-heading text-sm font-medium">What should we call you?</CardTitle>
              <CardDescription className="text-xs text-pretty">
                Pick a name for your library
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-center py-8">
                <input
                  autoFocus={step === 2}
                  name="userName"
                  value={name}
                  onChange={handleNameChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Your name"
                  maxLength={15}
                  className="w-full bg-transparent text-center text-5xl font-heading italic text-foreground placeholder:text-muted-foreground/20 outline-none"
                />
              </div>
            </CardContent>
            <CardFooter className="w-full flex items-center justify-between">
              <span className="text-xs text-muted-foreground pl-2 font-mono"><span className="text-sidebar-primary">{name.length}</span>/15</span>
              <Button
                onClick={handleSave}
                disabled={!name.trim()}
                className="rounded-none gap-1.5"
              >
                <CheckIcon className="size-4" />
                Save
              </Button>
            </CardFooter>
          </Card>
        </motion.div>
      </div>
    </div>
  )
}
