import * as React from "react"
import {
  TrashIcon,
  BookOpenIcon,
  PlayIcon,
  ImageSquareIcon,
  DatabaseIcon,
  FolderOpenIcon,
  LinkSimpleIcon,
  WarningIcon,
} from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import { Card } from "~/components/ui/card"
import { Progress } from "~/components/ui/progress"
import { ConfirmDeleteDialog } from "./confirm-delete-dialog"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip"

interface BookshelfCardCompactProps {
  name: string
  coverUrl?: string
  currentPage: number
  totalPages: number
  readPercent: number
  storageStatus: "local" | "in-folder" | "linked" | "unlinked"
  onOpen: () => void
  onDelete: () => void
}

const statusIcon: Record<BookshelfCardCompactProps["storageStatus"], React.ComponentType<{ className?: string }>> = {
  local: DatabaseIcon,
  "in-folder": FolderOpenIcon,
  linked: LinkSimpleIcon,
  unlinked: WarningIcon,
}

const statusIconColor: Record<BookshelfCardCompactProps["storageStatus"], string> = {
  local: "text-emerald-500",
  "in-folder": "text-sky-500",
  linked: "text-muted-foreground/50",
  unlinked: "text-amber-500",
}

const statusIconTooltip: Record<BookshelfCardCompactProps["storageStatus"], string> = {
  local: "Stored in browser",
  "in-folder": "Stored in library folder",
  linked: "Linked to original file",
  unlinked: "Source not accessible",
}

export function BookshelfCardCompact({
  name,
  coverUrl,
  currentPage,
  totalPages,
  readPercent,
  storageStatus,
  onOpen,
  onDelete,
}: BookshelfCardCompactProps) {
  return (
    <Card className="group relative flex w-full max-w-md flex-row items-center gap-3 p-3 border-px border-border/40 bg-card hover:bg-muted/10 transition-all duration-300">
      <div
        className="relative aspect-3/4 w-16 shrink-0 overflow-hidden border-[0.5px] border-border/30 bg-muted/30 cursor-pointer"
        onClick={onOpen}
      >
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={`Cover of ${name}`}
            className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <ImageSquareIcon className="size-6 text-muted-foreground/30" />
          </div>
        )}
      </div>

      <div className="flex justify-between h-full min-w-0 flex-1 flex-col gap-2 cursor-pointer" onClick={onOpen}>
        <p
          className="line-clamp-2 text-sm font-medium leading-snug text-pretty text-foreground"
          title={name}
        >
          {name}
        </p>

        <div className="flex flex-col gap-1.5">
          <Progress value={readPercent} aria-label="Reading progress" className="rounded-none h-1" />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <BookOpenIcon className="size-3.5" aria-hidden="true" />
              {currentPage.toLocaleString()} / {totalPages.toLocaleString()}
            </span>
            <span className="flex items-center gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>
                    {React.createElement(statusIcon[storageStatus], {
                      className: `size-3 ${statusIconColor[storageStatus]}`,
                    })}
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={4}>
                  {statusIconTooltip[storageStatus]}
                </TooltipContent>
              </Tooltip>
              <span className="font-mono">{readPercent}%</span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-2 shrink-0">
        <Button
          size="icon"
          className="size-9 rounded-full"
          onClick={onOpen}
          aria-label="Resume reading"
        >
          <PlayIcon className="size-4 fill-current" aria-hidden="true" />
        </Button>
        <ConfirmDeleteDialog onConfirm={onDelete}>
          <Button
            variant="outline"
            size="icon"
            className="size-9 rounded-full hover:bg-destructive/20 hover:text-destructive focus-visible:border-destructive/40 focus-visible:ring-destructive/20"
            onClick={(e) => e.stopPropagation()}
            aria-label="Delete document"
          >
            <TrashIcon className="size-4" />
          </Button>
        </ConfirmDeleteDialog>

      </div>
    </Card>
  )
}
