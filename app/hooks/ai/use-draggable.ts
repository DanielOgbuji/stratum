import { useState, useRef, useCallback, useEffect } from "react"

export function useDraggable() {
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0) return
      setIsDragging(true)
      dragStartRef.current = { x: e.clientX - dragOffset.x, y: e.clientY - dragOffset.y }
    },
    [dragOffset],
  )

  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const touch = e.touches[0]
      if (!touch) return
      setIsDragging(true)
      dragStartRef.current = { x: touch.clientX - dragOffset.x, y: touch.clientY - dragOffset.y }
    },
    [dragOffset],
  )

  useEffect(() => {
    if (!isDragging) return

    const handleMouseMove = (e: MouseEvent) => {
      setDragOffset({
        x: e.clientX - dragStartRef.current.x,
        y: e.clientY - dragStartRef.current.y,
      })
    }

    const handleMouseUp = () => {
      setIsDragging(false)
      setDragOffset({ x: 0, y: 0 })
    }

    globalThis.addEventListener("mousemove", handleMouseMove)
    globalThis.addEventListener("mouseup", handleMouseUp)
    return () => {
      globalThis.removeEventListener("mousemove", handleMouseMove)
      globalThis.removeEventListener("mouseup", handleMouseUp)
    }
  }, [isDragging])

  useEffect(() => {
    if (!isDragging) return

    const handleTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0]
      if (!touch) return
      setDragOffset({
        x: touch.clientX - dragStartRef.current.x,
        y: touch.clientY - dragStartRef.current.y,
      })
    }

    const handleTouchEnd = () => {
      setIsDragging(false)
      setDragOffset({ x: 0, y: 0 })
    }

    globalThis.addEventListener("touchmove", handleTouchMove, { passive: true })
    globalThis.addEventListener("touchend", handleTouchEnd)
    return () => {
      globalThis.removeEventListener("touchmove", handleTouchMove)
      globalThis.removeEventListener("touchend", handleTouchEnd)
    }
  }, [isDragging])

  return { dragOffset, isDragging, handleMouseDown, handleTouchStart }
}
