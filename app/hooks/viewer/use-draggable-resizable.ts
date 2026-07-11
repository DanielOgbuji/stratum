import * as React from "react"

interface Position {
  x: number
  y: number
}

interface Size {
  width: number
  height: number
}

export function useDraggableResizable() {
  const [position, setPosition] = React.useState<Position>({ x: 0, y: 0 })
  const [size, setSize] = React.useState<Size>({ width: 480, height: 580 })
  const [initialized, setInitialized] = React.useState(false)

  // Initialize position to be centered on mount (client-side only)
  /* eslint-disable react-hooks/set-state-in-effect -- mount-only centering logic; not derived state */
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const defaultLeft = Math.max(20, window.innerWidth / 2 - 240)
      const defaultTop = window.innerHeight - 580 - 64
      setPosition({ x: defaultLeft, y: defaultTop })
      setInitialized(true)
    }
  }, [])
  /* eslint-enable react-hooks/set-state-in-effect */

  // Snap back to default position on viewport resize (orientation change, window resize)
  React.useEffect(() => {
    if (typeof window === "undefined") return

    const resetPosition = () => {
      const defaultLeft = Math.max(20, window.innerWidth / 2 - 240)
      const defaultTop = window.innerHeight - 580 - 64
      setPosition({ x: defaultLeft, y: defaultTop })
    }

    globalThis.addEventListener("resize", resetPosition)
    return () => globalThis.removeEventListener("resize", resetPosition)
  }, [])

  // Dragging logic (supports mouse and touch)
  const handleDragStart = React.useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      const isTouch = "touches" in e
      // Only drag with left click or touch
      if (!isTouch && e.button !== 0) return

      // Don't drag if clicking buttons, inputs, etc. (unless it is a drag handle)
      const target = e.target as HTMLElement
      const isDragHandle = target.closest("[data-drag-handle]")
      if (
        (target.closest("button") && !isDragHandle) ||
        target.closest("input") ||
        target.closest("select") ||
        target.closest("textarea")
      ) {
        return
      }

      e.preventDefault()

      const clientX = isTouch ? e.touches[0].clientX : e.clientX
      const clientY = isTouch ? e.touches[0].clientY : e.clientY

      const startX = clientX - position.x
      const startY = clientY - position.y

      const controller = new AbortController()
      const { signal } = controller

      const handleMove = (moveEvent: MouseEvent | TouchEvent) => {
        if (moveEvent.cancelable) {
          moveEvent.preventDefault()
        }
        moveEvent.stopPropagation()

        const moveIsTouch = "touches" in moveEvent
        // For touchmove, make sure touches array is populated
        if (moveIsTouch && !moveEvent.touches.length) return

        const currentX = moveIsTouch
          ? moveEvent.touches[0].clientX
          : moveEvent.clientX
        const currentY = moveIsTouch
          ? moveEvent.touches[0].clientY
          : moveEvent.clientY

        setPosition({
          x: Math.max(
            0,
            Math.min(window.innerWidth - size.width, currentX - startX)
          ),
          y: Math.max(
            0,
            Math.min(window.innerHeight - size.height, currentY - startY)
          ),
        })
      }

      globalThis.addEventListener("mousemove", handleMove, { signal })
      globalThis.addEventListener("mouseup", () => controller.abort(), {
        signal,
      })
      globalThis.addEventListener("touchmove", handleMove, {
        passive: false,
        signal,
      })
      globalThis.addEventListener("touchend", () => controller.abort(), {
        signal,
      })
    },
    [position, size.width, size.height]
  )

  // Resizing logic (supports mouse and touch)
  const handleResizeStart = React.useCallback(
    (direction: "r" | "b" | "se") =>
      (e: React.MouseEvent | React.TouchEvent) => {
        const isTouch = "touches" in e
        if (!isTouch && e.button !== 0) return
        e.preventDefault()
        e.stopPropagation()

        const startWidth = size.width
        const startHeight = size.height
        const clientX = isTouch ? e.touches[0].clientX : e.clientX
        const clientY = isTouch ? e.touches[0].clientY : e.clientY
        const startX = clientX
        const startY = clientY

        const controller = new AbortController()
        const { signal } = controller

        const handleMove = (moveEvent: MouseEvent | TouchEvent) => {
          if (moveEvent.cancelable) {
            moveEvent.preventDefault()
          }
          moveEvent.stopPropagation()

          const moveIsTouch = "touches" in moveEvent
          if (moveIsTouch && !moveEvent.touches.length) return

          const currentX = moveIsTouch
            ? moveEvent.touches[0].clientX
            : moveEvent.clientX
          const currentY = moveIsTouch
            ? moveEvent.touches[0].clientY
            : moveEvent.clientY

          const deltaX = currentX - startX
          const deltaY = currentY - startY

          let newWidth = startWidth
          let newHeight = startHeight

          if (direction === "r" || direction === "se") {
            newWidth = Math.max(380, Math.min(800, startWidth + deltaX))
          }
          if (direction === "b" || direction === "se") {
            newHeight = Math.max(500, Math.min(900, startHeight + deltaY))
          }

          setSize({ width: newWidth, height: newHeight })
        }

        globalThis.addEventListener("mousemove", handleMove, { signal })
        globalThis.addEventListener("mouseup", () => controller.abort(), {
          signal,
        })
        globalThis.addEventListener("touchmove", handleMove, {
          passive: false,
          signal,
        })
        globalThis.addEventListener("touchend", () => controller.abort(), {
          signal,
        })
      },
    [size]
  )

  return {
    position,
    size,
    initialized,
    handleDragStart,
    handleResizeStart,
  }
}
