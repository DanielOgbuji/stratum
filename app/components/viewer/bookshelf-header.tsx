import * as React from "react"
import { motion, AnimatePresence } from "motion/react"
import {
  PlusIcon,
  FolderOpenIcon,
  SquaresFourIcon,
  RowsIcon,
  MagnifyingGlassIcon,
  XIcon,
  Spinner,
  LinkSimpleIcon,
  ArrowRightIcon,
} from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "~/components/ui/dialog"
import { Input } from "~/components/ui/input"
import { Field, FieldError, FieldDescription } from "~/components/ui/field"
import { ButtonGroup, ButtonGroupSeparator } from "~/components/ui/button-group"
import { Progress } from "~/components/ui/progress"
import { cn } from "~/lib/utils"

interface BookshelfHeaderProps {
  viewMode: "grid" | "compact"
  toggleViewMode: () => void
  libraryFolderActive: boolean
  onSetupFolder: () => void
  onFileSelect: (file: File) => void
  searchQuery: string
  onSearchChange: (value: string) => void
  onOpenUrl: (file: File) => void
}

export function BookshelfHeader({
  viewMode,
  toggleViewMode,
  libraryFolderActive,
  onSetupFolder,
  onFileSelect,
  searchQuery,
  onSearchChange,
  onOpenUrl,
}: BookshelfHeaderProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const searchInputRef = React.useRef<HTMLInputElement | null>(null)
  const [isSearching, setIsSearching] = React.useState(false)
  const [urlValue, setUrlValue] = React.useState("")
  const [urlError, setUrlError] = React.useState<string | null>(null)
  const [urlLoading, setUrlLoading] = React.useState(false)
  const [isUrlFocused, setIsUrlFocused] = React.useState(false)

  const isFolderSyncSupported = typeof window !== "undefined" && "showDirectoryPicker" in window

  const handleUrlSubmit = React.useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      setUrlError(null)
      const trimmed = urlValue.trim()
      if (!trimmed) return
      setUrlLoading(true)
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 30000)
      try {
        const res = await fetch(trimmed, { signal: controller.signal })
        if (!res.ok) {
          setUrlError("Server returned an error")
          return
        }
        const contentType = res.headers.get("content-type") || ""
        if (!contentType.includes("pdf") && !contentType.includes("application/octet-stream") && !contentType.includes("binary")) {
          setUrlError("URL does not point to a PDF")
          return
        }
        const blob = await res.blob()
        const name = trimmed.split("/").pop()?.split("?")[0] || "document.pdf"
        onOpenUrl(new File([blob], name, { type: "application/pdf" }))
        setUrlValue("")
      } catch {
        setUrlError("Could not reach this URL")
      } finally {
        clearTimeout(timeout)
        setUrlLoading(false)
      }
    },
    [urlValue, onOpenUrl]
  )

  const triggerSelect = React.useCallback(() => {
    inputRef.current?.click()
  }, [])

  const handleFileChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) {
        onFileSelect(file)
      }
      if (inputRef.current) {
        inputRef.current.value = ""
      }
    },
    [onFileSelect]
  )

  const openSearch = React.useCallback(() => {
    setIsSearching(true)
    requestAnimationFrame(() => searchInputRef.current?.focus())
  }, [])

  const closeSearch = React.useCallback(() => {
    setIsSearching(false)
    onSearchChange("")
  }, [onSearchChange])

  const handleSearchKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Escape") {
        closeSearch()
      }
    },
    [closeSearch]
  )

  return (
    <div className="mb-6 flex items-end justify-between border-b border-border pb-6 pt-16 gap-4 flex-wrap">
      <AnimatePresence mode="wait">
        {isSearching ? (
          <motion.div
            key="search"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15, ease: "easeInOut" }}
            className="flex-1"
          >
            <input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search documents..."
              autoFocus
              className="h-16 w-full bg-transparent -mb-6 mt-2 pr-6 text-6xl font-heading italic text-foreground placeholder:text-muted-foreground/30 outline-none"
            />
          </motion.div>
        ) : (
          <motion.div
            key="title"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.15, ease: "easeInOut" }}
            className="flex items-center gap-4"
          >
            <img
              src="/icons/logo-light.svg"
              alt="Stratum"
              className="h-14.5 w-auto dark:hidden"
            />
            <img
              src="/icons/logo-dark.svg"
              alt="Stratum"
              className="hidden h-14.5 w-auto dark:block"
            />
            <div>
              <h1 className="font-heading italic text-4xl text-foreground">Library</h1>
              <p className="mt-1.75 text-sm text-muted-foreground">
                All your saved documents in one place
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-center gap-4">
        {isSearching ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={closeSearch}
            className="rounded-none text-muted-foreground"
            title="Close search"
          >
            <XIcon />
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            onClick={openSearch}
            className="rounded-none text-muted-foreground"
            title="Search documents"
          >
            <MagnifyingGlassIcon className="size-5" />
          </Button>
        )}

        <Button
          variant="ghost"
          size="icon"
          onClick={toggleViewMode}
          className="rounded-none text-muted-foreground"
          title={viewMode === "grid" ? "Switch to compact view" : "Switch to grid view"}
        >
          {viewMode === "grid" ? (
            <RowsIcon className="size-5" />
          ) : (
            <SquaresFourIcon className="size-5" />
          )}
        </Button>

        {isFolderSyncSupported && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                onClick={onSetupFolder}
                className="gap-2"
              >
                <FolderOpenIcon className={libraryFolderActive ? "size-4 text-emerald-600" : "size-4 text-muted-foreground"} />
                <span>{libraryFolderActive ? "Active" : "Set Library Folder"}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent className="rounded-none max-w-64">
              {libraryFolderActive
                ? "Library folder is configured and connected"
                : "Pick a folder — Stratum creates a subfolder to store documents locally, avoiding repeated file-access prompts"}
            </TooltipContent>
          </Tooltip>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={handleFileChange}
        />
        <div className="flex items-center">
          <ButtonGroup>
            <Button onClick={triggerSelect} variant="secondary">
              <PlusIcon />
              <span>Open Document</span>
            </Button>
            <ButtonGroupSeparator />
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <LinkSimpleIcon />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Open from URL</DialogTitle>
                    <DialogDescription>Paste a link to a PDF document to open it.</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleUrlSubmit}>
                    <Field data-invalid={!!urlError || undefined}>
                      <div className="flex items-center gap-0">
                        <div className="relative flex-1">
                          <LinkSimpleIcon className={cn("pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 transition-colors", isUrlFocused ? "text-sidebar-primary" : "text-muted-foreground/30")} />
                          <Input
                            type="url"
                            value={urlValue}
                            disabled={urlLoading}
                            aria-invalid={!!urlError || undefined}
                            onChange={(e) => { setUrlValue(e.target.value); setUrlError(null) }}
                            onFocus={() => setIsUrlFocused(true)}
                            onBlur={() => setIsUrlFocused(false)}
                            placeholder="Paste a PDF link"
                            className="pl-8"
                          />
                        </div>
                        <Button type="submit" variant="outline" size="icon" disabled={!urlValue.trim() || urlLoading} className="-ml-px border-l-0">
                          {urlLoading ? <Spinner className="animate-spin" /> : <ArrowRightIcon />}
                        </Button>
                      </div>
                      {urlLoading ? (
                        <Progress className="mt-2" />
                      ) : (
                        <FieldDescription>e.g. https://example.com/document.pdf</FieldDescription>
                      )}
                      {urlError && <FieldError>{urlError}</FieldError>}
                    </Field>
                  </form>
                </DialogContent>
              </Dialog>
          </ButtonGroup>
        </div>
      </div>
    </div >
  )
}
