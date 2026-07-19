import { useRef } from "react"
import { CaretLeftIcon, CaretRightIcon, CameraIcon, FileTextIcon, XIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import { Attachment, AttachmentGroup, AttachmentMedia, AttachmentContent, AttachmentTitle, AttachmentActions, AttachmentAction } from "~/components/ui/attachment"
import { cn } from "~/lib/utils"

function PageAttachment({
  pageNumber,
  isAutoSent,
  hasImage,
  onRemove,
  onToggleImage,
  disabled = false,
}: Readonly<{
  pageNumber: number
  isAutoSent: boolean
  hasImage: boolean
  onRemove: () => void
  onToggleImage: () => void
  disabled?: boolean
}>) {
  return (
    <Attachment size="xs" className="min-w-28 max-w-36 shrink-0 has-data-[slot=attachment-media]:p-0">
      <AttachmentMedia variant={hasImage ? "image" : "icon"}>
        <button
          type="button"
          disabled={isAutoSent || disabled}
          onClick={onToggleImage}
          className={cn(
            "flex size-full items-center justify-center transition-all",
            hasImage ? "text-sidebar-primary" : "opacity-40 grayscale hover:opacity-100 hover:grayscale-0"
          )}
          aria-label={hasImage ? "Remove image" : "Attach image"}
        >
          {hasImage ? <CameraIcon /> : <FileTextIcon />}
        </button>
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>@{pageNumber}</AttachmentTitle>
      </AttachmentContent>
      <AttachmentActions>
        <AttachmentAction
          disabled={disabled}
          onClick={onRemove}
          aria-label={`Remove Page ${pageNumber}`}
          className="mr-0.5"
        >
          <XIcon className="size-4" />
        </AttachmentAction>
      </AttachmentActions>
    </Attachment>
  )
}

interface PageAttachmentsBarProps {
  combinedPages: number[]
  currentPage: number
  pinnedPages: number[]
  activeVisualPages: number[]
  isLoading: boolean
  onTogglePinPage: (page: number) => void
  onRemoveReferencedPage: (pageNum: number) => void
  toggleVisualPage: (pageNum: number) => void
}

export function PageAttachmentsBar({
  combinedPages,
  currentPage,
  pinnedPages,
  activeVisualPages,
  isLoading,
  onTogglePinPage,
  onRemoveReferencedPage,
  toggleVisualPage,
}: Readonly<PageAttachmentsBarProps>) {
  const attachmentGroupRef = useRef<HTMLDivElement>(null)

  const scrollAttachments = (dir: "prev" | "next") => {
    attachmentGroupRef.current?.scrollBy({ left: dir === "next" ? 200 : -200, behavior: "smooth" })
  }

  if (combinedPages.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border/40 bg-muted/50 text-[10px] text-muted-foreground select-none min-h-9">
      <div className="flex items-center flex-1 min-w-0">
        <Button variant="ghost" size="sm" className="shrink-0 px-2.5 h-7 hover:bg-transparent! hover:text-current! transition-none rounded-none" onClick={() => scrollAttachments("prev")}>
          <CaretLeftIcon />
        </Button>
        <AttachmentGroup ref={attachmentGroupRef} className="flex-1 min-w-0 gap-1">
          {combinedPages.map((pageNum) => {
            const isAutoSent = pageNum === currentPage
            const isImageSelected = activeVisualPages.includes(pageNum)
            const isPinned = pinnedPages.includes(pageNum)

            return (
              <PageAttachment
                key={pageNum}
                pageNumber={pageNum}
                isAutoSent={isAutoSent}
                hasImage={isImageSelected}
                disabled={isLoading}
                onRemove={() => {
                  if (isPinned) {
                    onTogglePinPage(pageNum)
                  }
                  onRemoveReferencedPage(pageNum)
                }}
                onToggleImage={() => {
                  if (!isAutoSent) {
                    toggleVisualPage(pageNum)
                  }
                }}
              />
            )
          })}
        </AttachmentGroup>
        <Button variant="ghost" size="sm" className="shrink-0 px-2.5 h-7 hover:bg-transparent! hover:text-current! transition-none rounded-none" onClick={() => scrollAttachments("next")}>
          <CaretRightIcon />
        </Button>
      </div>
    </div>
  )
}
