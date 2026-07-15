import * as React from "react"
import { PlusIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"
import { ButtonGroup, ButtonGroupSeparator } from "~/components/ui/button-group"
import { BookshelfSearchBar } from "~/components/viewer/bookshelf-search-bar"
import { UrlOpenDialog } from "~/components/viewer/url-open-dialog"
import { UsageIndicator } from "~/components/viewer/usage-indicator"

interface BookshelfHeaderProps {
  onFileSelect: (file: File) => void
  searchQuery: string
  onSearchChange: (value: string) => void
  onOpenUrl: (file: File) => void
  userName?: string
  usageInfo: { used: number; limit: number; ratio: number }
}

export function BookshelfHeader({
  onFileSelect,
  searchQuery,
  onSearchChange,
  onOpenUrl,
  userName,
  usageInfo,
}: Readonly<BookshelfHeaderProps>) {
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const [isSearching, setIsSearching] = React.useState(false)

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
  }, [])

  const closeSearch = React.useCallback(() => {
    setIsSearching(false)
    onSearchChange("")
  }, [onSearchChange])

  return (
    <div className="mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between pb-6 pt-12 gap-8 lg:gap-4">
      <div className="flex items-center gap-4 w-full lg:flex-1">
        <BookshelfSearchBar
          isSearching={isSearching}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onOpenSearch={openSearch}
          onCloseSearch={closeSearch}
          userName={userName}
        />

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={handleFileChange}
        />
        <div className="flex items-center shrink-0">
          <ButtonGroup>
            <Button onClick={triggerSelect} variant="secondary">
              <PlusIcon />
              <span>Open Document</span>
            </Button>
            <ButtonGroupSeparator />
            <UrlOpenDialog onOpenUrl={onOpenUrl} />
          </ButtonGroup>
        </div>

        <UsageIndicator
          ratio={usageInfo.ratio}
          used={usageInfo.used}
          limit={usageInfo.limit}
        />

      </div>
    </div>
  )
}
