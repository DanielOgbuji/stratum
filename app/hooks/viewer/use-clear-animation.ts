import { useCallback, useRef } from "react"

/**
 * useClearAnimation
 *
 * Drives the Transitions.dev "input clear with dissolve" effect.
 * Reads timing variables from :root CSS custom properties so live
 * tweaks apply on next clear without a code reload.
 *
 * Returns `triggerClear(query)` — call this with the current query
 * string at the moment the user clears the input.
 *
 * Refs the caller must forward:
 *   - wrapperRef   → the .t-clear element
 *   - mirrorRef    → the .t-clear-mirror element
 *   - placeholderRef → the .t-clear-placeholder element
 *   - glowRef      → the .t-clear-glow element
 */

interface ClearAnimationRefs {
  wrapperRef: React.RefObject<HTMLDivElement | null>
  mirrorRef: React.RefObject<HTMLDivElement | null>
  placeholderRef: React.RefObject<HTMLDivElement | null>
  glowRef: React.RefObject<HTMLDivElement | null>
}

function readVar(root: Element, name: string, fallback: number): number {
  const raw = getComputedStyle(root).getPropertyValue(name).trim()
  if (!raw) return fallback
  // handle "400ms" / "0.15" / "12px"
  return parseFloat(raw)
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5)
}

function easeInQuint(t: number): number {
  return Math.pow(t, 5)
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

      const root = document.documentElement

      const outDur = readVar(root, "--clear-out-dur", 400)
      const inDur = readVar(root, "--clear-in-dur", 400)
      const outFly = readVar(root, "--clear-out-fly", 12)
      const inFly = readVar(root, "--clear-in-fly", 12)
      const clearBlur = readVar(root, "--clear-blur", 2)
      const glowDelay = readVar(root, "--glow-delay", 50)
      const glowPeakAt = readVar(root, "--glow-peak-at", 0.15)
      const glowOpacity = readVar(root, "--glow-opacity", 0.85)
      const glowSpread = readVar(root, "--glow-spread", 1.5)

      wrapper.classList.add("is-clearing")

      // Populate mirror with current text
      mirror.textContent = query

      // ── Build glow gradient stack from words ──────────────────────────
      const words = query.split(/\s+/).filter(Boolean)
      const wrapW = wrapper.offsetWidth
      const wrapH = wrapper.offsetHeight

      // Estimate word positions by measuring widths in the mirror
      // (mirror is already set to full query text; we just measure substrings)
      const spans: Array<{ cx: number }> = []
      if (words.length > 0) {
        // Create an off-screen measuring canvas
        const canvas = document.createElement("canvas")
        const ctx = canvas.getContext("2d")
        if (ctx) {
          const cs = getComputedStyle(mirror)
          ctx.font = `${cs.fontSize} ${cs.fontFamily}`
          let cursor = 0
          for (const word of words) {
            const wordW = ctx.measureText(word).width
            spans.push({ cx: cursor + wordW / 2 })
            cursor += wordW + ctx.measureText(" ").width
          }
        }
      }

      const glowDur = outDur + inDur
      const glowStart = performance.now()

      const animateGlow = (now: number) => {
        const elapsed = now - glowStart - glowDelay
        if (elapsed < 0) {
          glowRafRef.current = requestAnimationFrame(animateGlow)
          return
        }
        const t = Math.min(elapsed / glowDur, 1)

        // Envelope: rise to glowPeakAt then fall
        let envelope: number
        if (t < glowPeakAt) {
          envelope = easeOutQuint(t / glowPeakAt)
        } else {
          envelope = 1 - easeInQuint((t - glowPeakAt) / (1 - glowPeakAt))
        }

        const opacity = envelope * glowOpacity

        if (spans.length > 0) {
          const gradients = spans.map(({ cx }) => {
            const rx = (glowSpread * wrapH) / 2
            const ry = wrapH * 0.6
            const cy = wrapH          // bottom edge
            return `radial-gradient(ellipse ${rx}px ${ry}px at ${cx}px ${cy}px, oklch(0.75 0.15 200 / 0.7), transparent 80%)`
          })
          glow.style.background = gradients.join(", ")
        } else {
          // fallback: full-width soft streak at bottom
          glow.style.background = `radial-gradient(ellipse 60% 60% at 50% 100%, oklch(0.75 0.15 200 / 0.7), transparent 80%)`
        }
        glow.style.opacity = String(opacity)

        if (t < 1) {
          glowRafRef.current = requestAnimationFrame(animateGlow)
        } else {
          glow.style.opacity = "0"
          glow.style.background = ""
        }
      }
      glowRafRef.current = requestAnimationFrame(animateGlow)

      // ── Mirror fly-up + fade out ──────────────────────────────────────
      const animStart = performance.now()

      const animateOut = (now: number) => {
        const t = Math.min((now - animStart) / outDur, 1)
        const ease = easeOutQuint(t)
        // slide DOWN as it exits (positive Y)
        mirror.style.transform = `translateY(${ease * outFly}px)`
        mirror.style.opacity = String(1 - ease)
        mirror.style.filter = t > 0.3 ? `blur(${ease * clearBlur}px)` : ""

        if (t < 1) {
          rafRef.current = requestAnimationFrame(animateOut)
        } else {
          // Phase 2: placeholder fly-in
          mirror.style.opacity = "0"
          mirror.style.transform = ""
          mirror.style.filter = ""

          const inStart = performance.now()
          const animateIn = (now2: number) => {
            const t2 = Math.min((now2 - inStart) / inDur, 1)
            const ease2 = easeOutQuint(t2)
            // enters from above, slides DOWN into place (negative Y → 0)
            placeholder.style.transform = `translateY(-${(1 - ease2) * inFly}px)`
            placeholder.style.opacity = String(ease2)

            if (t2 < 1) {
              rafRef.current = requestAnimationFrame(animateIn)
            } else {
              placeholder.style.transform = ""
              placeholder.style.opacity = ""
              wrapper.classList.remove("is-clearing")
              wrapper.classList.remove("has-value")
            }
          }
          rafRef.current = requestAnimationFrame(animateIn)
        }
      }
      rafRef.current = requestAnimationFrame(animateOut)
    },
    [wrapperRef, mirrorRef, placeholderRef, glowRef]
  )

  return { triggerClear }
}
