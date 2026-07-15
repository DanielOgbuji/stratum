import { Tooltip, TooltipTrigger, TooltipContent } from "~/components/ui/tooltip"

interface UsageIndicatorProps {
  ratio: number
  used: number
  limit: number
}

export function UsageIndicator({ ratio, used, limit }: Readonly<UsageIndicatorProps>) {
  let usageStrokeClass = "stroke-foreground"
  if (ratio >= 1) {
    usageStrokeClass = "stroke-destructive"
  } else if (ratio > 0.8) {
    usageStrokeClass = "stroke-orange-500"
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="flex items-center text-xs text-muted-foreground ml-1">
          <svg viewBox="0 0 36 36" className="size-6 -rotate-90">
            <path
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeOpacity="0.15"
            />
            <path
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeDasharray={`${Math.min(ratio, 1) * 100}, 100`}
              className={usageStrokeClass}
            />
          </svg>
        </div>
      </TooltipTrigger>
      <TooltipContent className="rounded-none">
        {limit > 0 ? `${(used / 1024 / 1024 / 1024).toFixed(1)} GB of ${(limit / 1024 / 1024 / 1024).toFixed(1)} GB` : "No limit set"}
      </TooltipContent>
    </Tooltip>
  )
}
