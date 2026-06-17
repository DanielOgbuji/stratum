import { useCallback, useRef } from "react"

/**
 * useClearAnimation
 *
 * Faithful implementation of the Transitions.dev "input clear with dissolve"
 * gallery routine. Reads all timing/easing vars from :root at call-time so
 * live CSS tweaks apply on the next clear without a reload.
 *
 * Contract (mirrors the spec exactly):
 *   - wrapperRef  → .t-clear element  (has-value / is-clearing classes live here)
 *   - mirrorRef   → .t-clear-mirror   (direct child of .t-clear, pre-filled with query)
 *   - placeholderRef → .t-clear-placeholder (direct child of .t-clear)
 *   - glowRef     → .t-clear-glow     (direct child of .t-clear)
 *
 * The `> input` CSS rule requires the real <input> to be a direct child of
 * .t-clear — keep it so in JSX.
 */

interface ClearAnimationRefs {
  wrapperRef: React.RefObject<HTMLDivElement | null>
  mirrorRef: React.RefObject<HTMLDivElement | null>
  placeholderRef: React.RefObject<HTMLDivElement | null>
  glowRef: React.RefObject<HTMLDivElement | null>
}

function readVar(name: string, fallback: number): number {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim()
  return raw ? parseFloat(raw) : fallback
}

// Approximates cubic-bezier(0.22, 1, 0.36, 1) — the spec's --clear-out/in-ease
function easeOutExpo(t: number): number {
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t)
}

function easeInQuint(t: number): number {
  return Math.pow(t, 5)
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5)
}

export function useClearAnimation({
  wrapperRef,
  mirrorRef,
  placeholderRef,
  glowRef,
}: ClearAnimationRefs) {
  const rafRef = useRef<number | undefined>(undefined)
  const glowRafRef = useRef<number | undefined>(undefined)

  const triggerClear = useCallback(
    (query: string) => {
      const wrapper = wrapperRef.current
      const mirror = mirrorRef.current
      const placeholder = placeholderRef.current
      const glow = glowRef.current
      if (!wrapper || !mirror || !placeholder || !glow) return

      // Cancel any in-flight animation
      if (rafRef.current !== undefined) cancelAnimationFrame(rafRef.current)
      if (glowRafRef.current !== undefined) cancelAnimationFrame(glowRafRef.current)

      // Read CSS vars at call-time (spec: parseFloat(getComputedStyle(root)...))
      const outDur    = readVar("--clear-out-dur",   400)
      const inDur     = readVar("--clear-in-dur",    400)
      const outFly    = readVar("--clear-out-fly",    12)
      const inFly     = readVar("--clear-in-fly",     12)
      const clearBlur = readVar("--clear-blur",        2)
      const glowDelay = readVar("--glow-delay",       50)
      const glowDur   = readVar("--clear-dur",      1000)
      const peakAt    = readVar("--glow-peak-at",    0.15)
      const glowOp    = readVar("--glow-opacity",    0.85)
      const spread    = readVar("--glow-spread",      1.5)

      // ── CRITICAL: pin placeholder to invisible BEFORE the class swap.
      // The CSS rule `.has-value .t-clear-placeholder { opacity:0 }` stops
      // applying the moment we remove `has-value` — without this the
      // placeholder snaps to opacity:1 immediately and is visible the whole
      // time the mirror is animating out.
      placeholder.style.opacity = "0"
      placeholder.style.transform = `translateY(${inFly}px)`

      // Flip classes per spec
      wrapper.classList.remove("has-value")
      wrapper.classList.add("is-clearing")

      // Populate mirror with the text that is about to dissolve
      mirror.textContent = query

      // ── Glow: per-word radial-gradient stack ─────────────────────────
      const wrapW = wrapper.offsetWidth
      const wrapH = wrapper.offsetHeight

      // Measure word centers via canvas (mirror has the right font)
      const words = query.split(/\s+/).filter(Boolean)
      const spans: Array<{ cx: number; hw: number }> = []
      const canvas = document.createElement("canvas")
      const ctx = canvas.getContext("2d")
      if (ctx && words.length > 0) {
        const cs = getComputedStyle(mirror)
        ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        let cursor = 0
        for (const word of words) {
          const w = ctx.measureText(word).width
          spans.push({ cx: cursor + w / 2, hw: w / 2 })
          cursor += w + ctx.measureText(" ").width
        }
      }

      // Fallback: one wide gradient covering full width
      const buildGradients = () => {
        if (spans.length === 0) {
          return `radial-gradient(ellipse ${wrapW * 0.6}px ${wrapH}px at 50% 50%, oklch(0.88 0.18 60 / 0.9), transparent 80%)`
        }
        return spans
          .map(({ cx, hw }) => {
            const rx = (hw + spread * wrapH) * 1.4
            const ry = wrapH * 0.9
            return `radial-gradient(ellipse ${rx}px ${ry}px at ${cx}px 50%, oklch(0.88 0.18 60 / 0.9), transparent 75%)`
          })
          .join(", ")
      }

      const glowStart = performance.now()
      const animateGlow = (now: number) => {
        const elapsed = now - glowStart - glowDelay
        if (elapsed < 0) {
          glowRafRef.current = requestAnimationFrame(animateGlow)
          return
        }
        const t = Math.min(elapsed / glowDur, 1)

        // Rise to peakAt then fall — the rise/peak/fall envelope from the spec
        let envelope: number
        if (t < peakAt) {
          envelope = easeOutQuint(t / peakAt)
        } else {
          envelope = 1 - easeInQuint((t - peakAt) / (1 - peakAt))
        }

        glow.style.background = buildGradients()
        glow.style.opacity = String(envelope * glowOp)

        if (t < 1) {
          glowRafRef.current = requestAnimationFrame(animateGlow)
        } else {
          glow.style.opacity = "0"
          glow.style.background = ""
        }
      }
      glowRafRef.current = requestAnimationFrame(animateGlow)

      // ── Mirror-out + placeholder-in run simultaneously ("mirrors the math")
      // Both share the same rAF tick; each uses its own duration.
      const animStart = performance.now()

      const animate = (now: number) => {
        const elapsed = now - animStart

        // Mirror: fly down + fade out
        if (elapsed <= outDur) {
          const tOut = elapsed / outDur
          const eOut = easeOutExpo(tOut)
          mirror.style.transform = `translateY(${eOut * outFly}px)`
          mirror.style.opacity   = String(1 - eOut)
          mirror.style.filter    = `blur(${eOut * clearBlur}px)`
        } else {
          mirror.style.transform = `translateY(${outFly}px)`
          mirror.style.opacity   = "0"
          mirror.style.filter    = `blur(${clearBlur}px)`
        }

        // Placeholder: fly in from above (negative Y → 0) + fade in
        // "mirrors the math" = same easing, opposite direction, same timing
        if (elapsed <= inDur) {
          const tIn  = elapsed / inDur
          const eIn  = easeOutExpo(tIn)
          placeholder.style.transform = `translateY(${(1 - eIn) * inFly}px)`
          placeholder.style.opacity   = String(eIn)
        } else {
          placeholder.style.transform = ""
          placeholder.style.opacity   = "1"
        }

        const done = elapsed >= Math.max(outDur, inDur)
        if (!done) {
          rafRef.current = requestAnimationFrame(animate)
        } else {
          // Reset all inline styles; let CSS take over again
          mirror.style.cssText      = ""
          placeholder.style.cssText = ""
          wrapper.classList.remove("is-clearing")
        }
      }
      rafRef.current = requestAnimationFrame(animate)
    },
    [wrapperRef, mirrorRef, placeholderRef, glowRef]
  )

  return { triggerClear }
}
