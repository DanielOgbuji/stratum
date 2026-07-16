import type { DocumentMetadata } from "~/lib/db"
import { Bookshelf } from "~/components/viewer/bookshelf"
import { OnboardingLanding } from "~/components/viewer/onboarding-landing"
import { EmptyStateLanding } from "~/components/viewer/empty-state-landing"

interface LandingPagesProps {
  recentFiles: DocumentMetadata[]
  handleOpenRecent: (id: string) => void
  deleteRecentDocument: (id: string) => void
  openDocument: (file: File) => void
  userName: string
  usageRefreshKey: number
  onboardingComplete: boolean
  showOnboarding: boolean
  onboardingStep: number
  setOnboardingStep: React.Dispatch<React.SetStateAction<number>>
  setUserName: (name: string) => void
  setOnboardingComplete: (complete: boolean) => void
}

export function LandingPages(props: Readonly<LandingPagesProps>) {
  if (props.recentFiles.length > 0) {
    return (
      <Bookshelf
        documents={props.recentFiles}
        onOpenDocument={props.handleOpenRecent}
        onDeleteDocument={props.deleteRecentDocument}
        onFileSelect={props.openDocument}
        onOpenUrl={props.openDocument}
        userName={props.userName}
        usageRefreshKey={props.usageRefreshKey}
      />
    )
  }
  if (!props.onboardingComplete) {
    return (
      <OnboardingLanding
        userName={props.userName}
        setUserName={props.setUserName}
        setOnboardingComplete={props.setOnboardingComplete}
        showOnboarding={props.showOnboarding}
        onboardingStep={props.onboardingStep}
        setOnboardingStep={props.setOnboardingStep}
      />
    )
  }
  return <EmptyStateLanding userName={props.userName} openDocument={props.openDocument} />
}
