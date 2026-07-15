import * as React from "react"
import { motion, AnimatePresence } from "motion/react"
import { XIcon, MagnifyingGlassIcon } from "@phosphor-icons/react"
import { Button } from "~/components/ui/button"

interface BookshelfSearchBarProps {
  isSearching: boolean
  searchQuery: string
  onSearchChange: (value: string) => void
  onOpenSearch: () => void
  onCloseSearch: () => void
  userName?: string
}

export function BookshelfSearchBar({
  isSearching,
  searchQuery,
  onSearchChange,
  onOpenSearch,
  onCloseSearch,
  userName,
}: Readonly<BookshelfSearchBarProps>) {
  const searchInputRef = React.useRef<HTMLInputElement | null>(null)

  const handleSearchKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Escape") {
        onCloseSearch()
      }
    },
    [onCloseSearch]
  )

  const searchButton = isSearching ? (
    <Button
      variant="ghost"
      size="icon"
      onClick={onCloseSearch}
      className="rounded-none text-muted-foreground"
      title="Close search"
    >
      <XIcon />
    </Button>
  ) : (
    <Button
      variant="ghost"
      size="icon"
      onClick={onOpenSearch}
      className="rounded-none text-muted-foreground"
      title="Search documents"
    >
      <MagnifyingGlassIcon className="size-5" />
    </Button>
  )

  return (
    <>
      <AnimatePresence mode="wait">
        {isSearching ? (
          <motion.div
            key="search"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15, ease: "easeInOut" }}
            className="flex items-center w-full lg:flex-1 min-h-18"
          >
            <input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search documents..."
              autoFocus
              className="h-16 w-full bg-transparent pr-6 text-6xl font-heading italic text-foreground placeholder:text-muted-foreground/30 outline-none"
            />
          </motion.div>
        ) : (
          <motion.div
            key="title"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.15, ease: "easeInOut" }}
            className="flex items-center gap-4 w-full lg:flex-1 min-h-18"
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
              <h1 className="font-heading italic text-4xl text-foreground">{userName ? `${userName}'s Library` : "Library"}</h1>
              <p className="mt-1.75 text-sm text-muted-foreground">
                All your saved documents in one place
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {searchButton}
    </>
  )
}
