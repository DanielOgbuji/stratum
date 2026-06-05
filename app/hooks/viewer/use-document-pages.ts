import * as React from "react"

export function useDocumentPages(pageCount: number) {
  return React.useMemo(
    () => Array.from({ length: pageCount }, (_, index) => index + 1),
    [pageCount]
  )
}
