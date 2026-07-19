import { useState, useEffect } from "react"

type Placement = "top" | "bottom"

interface FloatingPosition {
  left: number
  top: number
  placement: Placement
  arrowLeft: number
}

interface UseFloatingPositionParams {
  coords: { left: number; top: number; width: number; height: number } | null
  elementHeight: number
  elementWidth: number
}

export function useFloatingPosition({ coords, elementHeight, elementWidth }: UseFloatingPositionParams) {
  const [position, setPosition] = useState<FloatingPosition | null>(null)

  useEffect(() => {
    if (!coords) {
      setPosition(null)
      return
    }

    const stepperHeight = elementHeight
    const stepperWidth = elementWidth
    const spacing = 14
    const screenHeight = globalThis.innerHeight
    const screenWidth = globalThis.innerWidth

    let targetTop = coords.top + coords.height + spacing
    let placement: Placement = "bottom"

    if (targetTop + stepperHeight > screenHeight) {
      targetTop = coords.top - stepperHeight - spacing
      placement = "top"
    }

    targetTop = Math.max(12, Math.min(targetTop, screenHeight - stepperHeight - 12))

    let targetLeft = coords.left + coords.width / 2 - stepperWidth / 2
    targetLeft = Math.max(12, Math.min(targetLeft, screenWidth - stepperWidth - 12))

    const highlightCenter = coords.left + coords.width / 2
    const relativeArrowLeft = highlightCenter - targetLeft
    const arrowLeftPercentage = Math.max(16, Math.min((relativeArrowLeft / stepperWidth) * 100, 84))

    setPosition({ left: targetLeft, top: targetTop, placement, arrowLeft: arrowLeftPercentage })
  }, [coords, elementHeight, elementWidth])

  return position
}
