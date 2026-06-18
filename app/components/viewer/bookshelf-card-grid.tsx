import * as React from "react"
import {
  TrashIcon,
  BookOpenIcon,
  ClockIcon,
  FileTextIcon,
  PlayIcon,
  ImageSquareIcon,
  DatabaseIcon,
  FolderOpenIcon,
  LinkSimpleIcon,
  WarningIcon,
} from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import { ConfirmDeleteDialog } from "./confirm-delete-dialog"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { Progress } from "~/components/ui/progress"
import { Separator } from "~/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip"

interface BookshelfCardGridProps {
  name: string
  coverUrl?: string
  lastOpenedRelative: string
  currentPage: number
  totalPages: number
  readPercent: number
  remainingPages: number
  fileSizeStr: string
  timeLeft: string
  storageStatus: "local" | "in-folder" | "linked" | "unlinked"
  onOpen: () => void
  onDelete: () => void
}

const statusIcon: Record<BookshelfCardGridProps["storageStatus"], React.ComponentType<{ className?: string }>> = {
  local: DatabaseIcon,
  "in-folder": FolderOpenIcon,
  linked: LinkSimpleIcon,
  unlinked: WarningIcon,
}

const statusIconColor: Record<BookshelfCardGridProps["storageStatus"], string> = {
  local: "text-emerald-500",
  "in-folder": "text-sky-500",
  linked: "text-muted-foreground/50",
  unlinked: "text-amber-500",
}

const statusIconTooltip: Record<BookshelfCardGridProps["storageStatus"], string> = {
  local: "Stored in browser",
  "in-folder": "Stored in library folder",
  linked: "Linked to original file",
  unlinked: "Source not accessible",
}

export function BookshelfCardGrid({
  name,
  coverUrl,
  lastOpenedRelative,
  currentPage,
  totalPages,
  readPercent,
  remainingPages,
  fileSizeStr,
  timeLeft,
  storageStatus,
  onOpen,
  onDelete,
}: BookshelfCardGridProps) {
  return (
    <Card className="group relative w-full max-w-md gap-0 overflow-hidden p-0 border-px border-border/40 bg-card hover:bg-muted/10 transition-all duration-300">
      <CardHeader className="flex flex-row items-center justify-between gap-3 px-6 pt-6 pb-5">
        <CardTitle className="font-heading text-lg leading-none tracking-tight text-foreground">
          Opened {lastOpenedRelative}
        </CardTitle>
        <span className="text-xs text-muted-foreground shrink-0 font-medium">
          {remainingPages.toLocaleString()} pages remaining
        </span>
      </CardHeader>

      <CardContent className="flex gap-4 px-6 pb-6 cursor-pointer" onClick={onOpen}>
        <div className="relative aspect-3/4 w-24 shrink-0 overflow-hidden border-[0.5px] border-border/30 bg-muted/30">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={`Cover of ${name}`}
              className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <ImageSquareIcon className="size-8 text-muted-foreground/30" />
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
          <div className="flex flex-col gap-1">
            <p
              className="line-clamp-3 text-sm font-medium leading-snug text-pretty text-foreground"
              title={name}
            >
              {name}
            </p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <FileTextIcon className="size-3.5" aria-hidden="true" />
              <span className="font-mono uppercase tracking-wide">
                PDF
              </span>
              <span
                aria-hidden="true"
                className="size-1 rounded-full bg-border"
              />
              <span>{fileSizeStr}</span>
              <span className="size-1 rounded-full bg-border" aria-hidden="true" />
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>
                    {React.createElement(statusIcon[storageStatus], {
                      className: `size-3.5 ${statusIconColor[storageStatus]}`,
                    })}
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={4}>
                  {statusIconTooltip[storageStatus]}
                </TooltipContent>
              </Tooltip>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-medium text-foreground">
                <BookOpenIcon className="size-3.5" aria-hidden="true" />
                Page {currentPage.toLocaleString()} of {totalPages.toLocaleString()}
              </span>
              <span className="font-mono text-muted-foreground">
                {readPercent}%
              </span>
            </div>
            <Progress value={readPercent} aria-label="Reading progress" className="rounded-none h-1" />
          </div>
        </div>
      </CardContent>

      <Separator className="bg-border/30" />

      <CardFooter className="flex items-center justify-between px-6 py-4 text-xs text-muted-foreground bg-muted/10">
        <span className="flex items-center gap-1.5 font-medium italic">
          <ClockIcon className="size-3.5" aria-hidden="true" />
          {timeLeft}
        </span>
        <div className="flex items-center gap-2 shrink-0">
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
          <Button
            size="icon"
            className="size-9 rounded-full"
            onClick={onOpen}
            aria-label="Resume reading"
          >
            <PlayIcon className="size-4 fill-current" aria-hidden="true" />
          </Button>
        </div>
      </CardFooter>
    </Card>
  )
}
