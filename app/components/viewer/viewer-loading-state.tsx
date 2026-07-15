import { Spinner } from "~/components/ui/spinner"

interface LoadingIndicatorProps {
  message: string
}

function LoadingIndicator({ message }: Readonly<LoadingIndicatorProps>) {
  return (
    <div
      className="flex flex-col items-center gap-4"
      role="status"
      aria-live="polite"
    >
      <Spinner className="size-10 text-muted-foreground" />
      <span className="font-heading text-xl text-muted-foreground">
        {message}
      </span>
    </div>
  )
}

export function AppLoadingScreen() {
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-background">
      <LoadingIndicator message="Loading engine..." />
    </div>
  )
}

export function ViewerLoadingOverlay() {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-xs">
      <LoadingIndicator message="Processing document..." />
    </div>
  )
}
