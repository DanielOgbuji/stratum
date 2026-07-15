import { useState, useCallback } from "react"

export function useAiPageTracking() {
  const [activeVisualPages, setActiveVisualPages] = useState<number[]>([])
  const [referencedPages, setReferencedPages] = useState<number[]>([])
  const [pinnedPages, setPinnedPages] = useState<number[]>([])

  const toggleVisualPage = useCallback((pageNum: number) => {
    setActiveVisualPages((prev) =>
      prev.includes(pageNum)
        ? prev.filter((p) => p !== pageNum)
        : [...prev, pageNum]
    )
  }, [])

  const removeReferencedPage = useCallback((pageNum: number) => {
    setReferencedPages((prev) => prev.filter((p) => p !== pageNum))
  }, [])

  const togglePinPage = useCallback((pageNum: number) => {
    setPinnedPages((prev) => {
      if (prev.includes(pageNum)) return prev.filter((p) => p !== pageNum)
      return [...prev, pageNum]
    })
  }, [])

  return {
    activeVisualPages,
    setActiveVisualPages,
    referencedPages,
    setReferencedPages,
    pinnedPages,
    setPinnedPages,
    toggleVisualPage,
    removeReferencedPage,
    togglePinPage,
  }
}
