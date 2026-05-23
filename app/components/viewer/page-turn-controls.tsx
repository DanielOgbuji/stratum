import * as React from "react"
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react"
import { cn } from "~/lib/utils"

interface PageTurnControlsProps {
  isReady: boolean
  pageCount: number
  currentPage: number
  zoomValue: number
  onPrevPage: () => void
  onNextPage: () => void
}

interface PageTurnButtonProps {
  side: "left" | "right"
  disabled: boolean
  label: string
  onClick: () => void
  children: React.ReactNode
}

function PageTurnButton({
  side,
  disabled,
  label,
  onClick,
  children,
}: PageTurnButtonProps) {
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      onClick={onClick}
      className={cn(
        "absolute top-1/2 z-10 -translate-y-1/2 cursor-pointer text-white/50 transition-colors duration-200 select-none hover:text-white focus-visible:outline-hidden",
        side === "left" ? "left-6" : "right-6",
        disabled && "pointer-events-none opacity-20"
      )}
      aria-label={label}
      aria-disabled={disabled ? "true" : "false"}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          if (disabled) return
          onClick()
        }
      }}
    >
      {children}
    </div>
  )
}

export function PageTurnControls({
  isReady,
  pageCount,
  currentPage,
  zoomValue,
  onPrevPage,
  onNextPage,
}: PageTurnControlsProps) {
  if (!isReady || pageCount <= 1 || zoomValue > 1) {
    return null
  }

  return (
    <>
      <PageTurnButton
        side="left"
        disabled={currentPage <= 1}
        label="Previous Page"
        onClick={onPrevPage}
      >
        <CaretLeftIcon className="size-16 drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)] filter" />
      </PageTurnButton>
      <PageTurnButton
        side="right"
        disabled={currentPage >= pageCount}
        label="Next Page"
        onClick={onNextPage}
      >
        <CaretRightIcon className="size-16 drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)] filter" />
      </PageTurnButton>
    </>
  )
}
