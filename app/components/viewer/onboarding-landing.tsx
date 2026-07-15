import { motion } from "motion/react"
import { OnboardingWizard } from "~/components/viewer/onboarding-wizard"
import { StratumWordmark } from "~/components/viewer/stratum-wordmark"
import { setLimitMb } from "~/lib/opfs"
import type { Dispatch, SetStateAction } from "react"

interface OnboardingLandingProps {
  userName: string
  setUserName: (name: string) => void
  setOnboardingComplete: (complete: boolean) => void
  showOnboarding: boolean
  onboardingStep: number
  setOnboardingStep: Dispatch<SetStateAction<number>>
}

export function OnboardingLanding({
  userName,
  setUserName,
  setOnboardingComplete,
  showOnboarding,
  onboardingStep,
  setOnboardingStep,
}: Readonly<OnboardingLandingProps>) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-10">
      <div className="t-stagger flex flex-col items-center">
        <div className="h-5 self-start ml-16 -mb-1">
          {onboardingStep === 2 && (
            <p className="t-stagger-line t-stagger-line--1 font-heading text-sm text-muted-foreground select-none italic font-medium">
              {userName ? `Hello ${userName}, Welcome to` : "Hello, Welcome to"}
            </p>
          )}
        </div>
        <StratumWordmark className="t-stagger-line t-stagger-line--2" />
      </div>
      <motion.div
        className="w-full"
        initial={false}
        animate={showOnboarding ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <OnboardingWizard
          onComplete={async (name, limitMb) => {
            await setLimitMb(limitMb)
            setUserName(name)
            setOnboardingComplete(true)
          }}
          onNameChange={setUserName}
          onStepChange={setOnboardingStep}
        />
      </motion.div>
    </div>
  )
}
