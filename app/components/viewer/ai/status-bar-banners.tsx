interface StatusBarBannersProps {
  speechError: string | null
  isOnline: boolean
  cooldownSecs: number | null
}

export function StatusBarBanners({ speechError, isOnline, cooldownSecs }: Readonly<StatusBarBannersProps>) {
  return (
    <>
      {speechError && (
        <div className="border-y border-destructive/20 bg-destructive/15 px-3 py-2 text-[10px] leading-normal font-semibold text-destructive select-none">
          {speechError}
        </div>
      )}

      {!isOnline && (
        <div className="border-y border-muted-foreground/20 bg-muted/30 px-3 py-2 text-[10px] leading-normal font-semibold text-muted-foreground select-none text-center">
          No internet connection. AI requires a network connection to respond.
        </div>
      )}
      {cooldownSecs !== null && cooldownSecs > 0 && (
        <div className="border-y border-amber-500/20 bg-amber-500/10 px-3 py-2 text-[10px] leading-normal font-semibold text-amber-600 select-none text-center">
          All API keys rate-limited. Retrying automatically in {cooldownSecs}s...
        </div>
      )}
    </>
  )
}
