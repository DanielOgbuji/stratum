
interface IndexingProgressBarProps {
  progress: number
  isComplete: boolean
}

export function IndexingProgressBar({
  progress,
  isComplete,
}: Readonly<IndexingProgressBarProps>) {
  if (isComplete || progress >= 100) return null

  return (
    <div className="w-full border-t border-border select-none animate-in fade-in slide-in-from-bottom duration-300">
      <div className="flex items-center gap-1.5 px-2 py-1">
        <div className="size-2.5 shrink-0 rounded-full border border-sidebar-primary border-t-transparent animate-spin" />
        <span className="text-[9px] text-muted-foreground tracking-wide truncate italic flex-1">
          Indexing...
        </span>
        <span className="text-[9px] text-muted-foreground tabular-nums shrink-0">{progress}%</span>
      </div>
      <div className="h-0.5 w-full bg-muted overflow-hidden">
        <div
          className="h-full bg-sidebar-primary transition-all duration-300 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  )
}
