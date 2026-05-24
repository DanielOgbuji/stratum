import * as React from "react"
import { ListIcon, XIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import { ScrollArea } from "~/components/ui/scroll-area"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "~/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import type {
  PDFDocumentProxy,
  ResolvedOutlineItem,
} from "~/hooks/use-stratum-viewer"
import { DocumentOutline } from "~/components/viewer/document-outline"
import { DocumentThumbnailGrid } from "~/components/viewer/document-thumbnail-grid"

type NavigationTab = "contents" | "thumbnails"

interface DocumentNavigationSheetProps {
  isReady: boolean
  pageCount: number
  currentPage: number
  outline: ResolvedOutlineItem[] | null
  pdfDocument: PDFDocumentProxy | null
  onPageSelect: (page: number) => void
}

function CloseButton() {
  return (
    <SheetClose asChild>
      <Button
        variant="ghost"
        size="icon"
        className="h-8.5 w-8.5 shrink-0 rounded-none border border-transparent bg-muted text-muted-foreground hover:bg-foreground/10 hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-offset-2"
        aria-label="Close panel"
      >
        <XIcon className="size-4" />
      </Button>
    </SheetClose>
  )
}

export function DocumentNavigationSheet({
  isReady,
  pageCount,
  currentPage,
  outline,
  pdfDocument,
  onPageSelect,
}: DocumentNavigationSheetProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState<NavigationTab>("thumbnails")
  const [hasUserSelectedTab, setHasUserSelectedTab] = React.useState(false)
  const hasOutline = Boolean(outline?.length)
  const hasUserSelectedTabRef = React.useRef(hasUserSelectedTab)

  React.useEffect(() => {
    hasUserSelectedTabRef.current = hasUserSelectedTab
  }, [hasUserSelectedTab])

  React.useEffect(() => {
    if (!hasUserSelectedTabRef.current) {
      setActiveTab(hasOutline ? "contents" : "thumbnails")
    }
  }, [hasOutline])

  const handleTabChange = (value: string) => {
    setActiveTab(value as NavigationTab)
    setHasUserSelectedTab(true)
  }

  const handlePageSelect = React.useCallback(
    (page: number) => {
      onPageSelect(page)
      setIsOpen(false)
    },
    [onPageSelect]
  )

  if (!isReady || pageCount <= 0) {
    return null
  }

  return (
    <div className="absolute bottom-3 left-4 z-20">
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative h-12 w-12 rounded-none bg-popover/70 text-popover-foreground shadow-md ring-1 ring-foreground/10 transition-all duration-200 before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 hover:bg-popover"
            aria-label="Outline and Previews"
          >
            <ListIcon className="size-5" />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="flex w-80 flex-col rounded-none border-r border-border bg-popover/95 p-0 shadow-2xl backdrop-blur-md sm:max-w-sm"
        >
          <SheetDescription className="sr-only">
            Document outline sections and page thumbnail previews.
          </SheetDescription>
          <Tabs
            value={activeTab}
            onValueChange={handleTabChange}
            className="flex h-full flex-1 flex-col gap-0"
          >
            <SheetHeader className="flex flex-row items-center gap-3 border-b border-border bg-card p-3">
              {hasOutline ? (
                <>
                  <SheetTitle className="sr-only">
                    Document Navigation
                  </SheetTitle>
                  <TabsList className="grid h-9 flex-1 grid-cols-2 rounded-none bg-muted p-1">
                    <TabsTrigger
                      value="contents"
                      className="rounded-none text-xs font-semibold"
                    >
                      Contents
                    </TabsTrigger>
                    <TabsTrigger
                      value="thumbnails"
                      className="rounded-none text-xs font-semibold"
                    >
                      Thumbnails
                    </TabsTrigger>
                  </TabsList>
                  <CloseButton />
                </>
              ) : (
                <div className="flex h-9 w-full items-center justify-between gap-2 pl-3">
                  <SheetTitle className="font-heading text-xs font-semibold tracking-wider text-foreground uppercase select-none">
                    Thumbnails
                  </SheetTitle>
                  <CloseButton />
                </div>
              )}
            </SheetHeader>

            {hasOutline && (
              <TabsContent
                value="contents"
                className="flex min-h-0 flex-1 flex-col"
              >
                <ScrollArea className="min-h-0 flex-1">
                  <div className="flex flex-col gap-1 p-3">
                    <DocumentOutline
                      items={outline!}
                      currentPage={currentPage}
                      onPageSelect={handlePageSelect}
                    />
                  </div>
                </ScrollArea>
              </TabsContent>
            )}

            <TabsContent
              value="thumbnails"
              className="flex min-h-0 flex-1 flex-col"
            >
              <ScrollArea className="min-h-0 flex-1">
                <DocumentThumbnailGrid
                  pageCount={pageCount}
                  pdfDocument={pdfDocument}
                  currentPage={currentPage}
                  onPageSelect={handlePageSelect}
                />
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>
    </div>
  )
}
