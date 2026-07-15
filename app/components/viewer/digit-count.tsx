import { useEffect, useRef } from "react"

interface DigitCountProps {
  value: number | null   // null = hide (no query / searching)
  className?: string
}

/**
 * Renders a number as individual .t-digit spans and replays the
 * Transitions.dev "Number pop-in" animation whenever the value changes.
 *
 * Replay pattern (from the spec):
 *   remove .is-animating → swap text → force reflow → re-add .is-animating
 *
 * Stagger: digits beyond index 0 get data-stagger="1" and "2" capped at 2.
 */
export function DigitCount({ value, className }: Readonly<DigitCountProps>) {
  const groupRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const group = groupRef.current
    if (!group || value === null) return

    // Remove → reflow → re-add (the spec replay pattern)
    group.classList.remove("is-animating")
    // eslint-disable-next-line sonarjs/void-use -- intentional reflow read
    void group.offsetWidth
    group.classList.add("is-animating")
  }, [value])

  if (value === null) return null

  const digits = String(value).split("")

  return (
    <span
      ref={groupRef}
      className={`t-digit-group tabular-nums${className != null ? " " + className : ""}`}
      aria-label={String(value)}
    >
      {digits.map((ch, i) => (
        <span
          // eslint-disable-next-line @eslint-react/no-array-index-key -- digits of a number; entire list replaced on value change
          key={`d-${i}-${ch}`}
          className="t-digit"
          // stagger index capped at 2 (CSS only defines up to data-stagger="2")
          data-stagger={i === 0 ? undefined : Math.min(i, 2)}
          aria-hidden="true"
        >
          {ch}
        </span>
      ))}
    </span>
  )
}
