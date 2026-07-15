import { useCallback, useRef } from "react"

/**
 * useClearAnimation — 1:1 port of the official Transitions.dev
 * "Input clear with dissolve" (P13) gallery routine.
 *
 * Source: https://github.com/Jakubantalik/transitions.dev
 * (script[data-react-key="p13"] in index.html)
 *
 * Only adaptation: accepts refs + a string value rather than
 * reading from an uncontrolled <input> directly, because our
 * dialog is a controlled React component.
 */

interface ClearAnimationRefs {
  wrapperRef:     React.RefObject<HTMLDivElement | null>
  mirrorRef:      React.RefObject<HTMLDivElement | null>
  placeholderRef: React.RefObject<HTMLDivElement | null>
  glowRef:        React.RefObject<HTMLDivElement | null>
}

// ── helpers copied verbatim from the gallery source ───────────────────────

function readNum(name: string, fb: number): number {
  const v = Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue(name)
  )
  return Number.isFinite(v) ? v : fb
}

function readEase(name: string, fb: string): string {
  const v = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim()
  return v || fb
}

function makeEase(ease: string): (t: number) => number {
  const m = /cubic-bezier\s*\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/i.exec(ease)
  if (!m) return (t) => t
  const [x1, y1, x2, y2] = [m[1], m[2], m[3], m[4]].map(Number.parseFloat)
  const cx = 3 * x1,  bx = 3 * (x2 - x1) - cx,  ax = 1 - cx - bx
  const cy = 3 * y1,  by = 3 * (y2 - y1) - cy,  ay = 1 - cy - by
  const sX = (s: number) => ((ax * s + bx) * s + cx) * s
  const sY = (s: number) => ((ay * s + by) * s + cy) * s
  const dX = (s: number) => (3 * ax * s + 2 * bx) * s + cx
  return (t) => {
    if (t <= 0) return 0
    if (t >= 1) return 1
    let s = t
    for (let i = 0; i < 8; i++) {
      const dx = sX(s) - t
      if (Math.abs(dx) < 1e-6) break
      const d = dX(s)
      if (d === 0) break
      s -= dx / d
    }
    return sY(s)
  }
}

// Singleton canvas context — matches the gallery's `buildLayers._ctx` pattern
let _canvasCtx: CanvasRenderingContext2D | null = null
function getCtx(): CanvasRenderingContext2D | null {
  if (_canvasCtx) return _canvasCtx
  const c = document.createElement("canvas").getContext("2d")
  if (c) {
    // Must match the input's actual rendered font.
    // Gallery hardcodes "400 13px Inter, sans-serif" — we match our xs class.
    c.font = "400 12px Inter, ui-sans-serif, system-ui, sans-serif"
    _canvasCtx = c
  }
  return _canvasCtx
}

function buildLayers(wrap: HTMLElement, text: string): string {
  const inputW  = wrap.clientWidth || 280
  // padLeft: matches the gallery's 32px (search-icon offset).
  // Our icon is outside .t-clear; small nudge keeps glow from hugging left edge.
  const padLeft = 0
  const segments = text.split(/(\s+)/)
  const spread = readNum("--glow-spread", 1.5)
  const ctx = getCtx()

  // Light = black radials (multiply blend), dark = white radials (screen blend).
  const isDark = document.documentElement.getAttribute("data-theme") === "dark"
    || document.documentElement.classList.contains("dark")
  const rgb = isDark ? "255,255,255" : "0,0,0"

  const layers: string[] = []
  let x = 0
  for (const seg of segments) {
    const w = ctx ? ctx.measureText(seg).width : seg.length * 7
    if (seg.trim()) {
      const cx = padLeft + x + w / 2
      const hw = Math.max(w * 0.45, 8) * spread
      const stops = [
        { dx: -hw * 0.4,  rw: hw * 0.6,  rh: 7, a: 0.10 },
        { dx: -hw * 0.15, rw: hw * 0.85, rh: 8, a: 0.16 },
        { dx: hw * 0.15,  rw: hw * 0.85, rh: 8, a: 0.14 },
        { dx: hw * 0.4,   rw: hw * 0.55, rh: 7, a: 0.08 },
      ]
      for (const l of stops) {
        const lx = ((cx + l.dx) / inputW * 100).toFixed(2)
        layers.push(
          `radial-gradient(ellipse ${Math.max(l.rw, 2).toFixed(1)}px ${l.rh}px at ${lx}% 100%, rgba(${rgb},${l.a.toFixed(3)}), transparent)`
        )
      }
    }
    x += w
  }
  return layers.join(", ")
}

// ── hook ──────────────────────────────────────────────────────────────────

export function useClearAnimation({
  wrapperRef,
  mirrorRef,
  placeholderRef,
  glowRef,
}: ClearAnimationRefs) {
  const isClearingRef = useRef(false)
  const rafRef     = useRef<number | undefined>(undefined)

  const cancelClear = useCallback(() => {
    if (rafRef.current !== undefined) cancelAnimationFrame(rafRef.current)
    rafRef.current = undefined
    if (!isClearingRef.current) return
    const wrap   = wrapperRef.current
    const mirror = mirrorRef.current
    const fakePh = placeholderRef.current
    const glow   = glowRef.current
    wrap?.classList.remove("is-clearing")
    if (mirror && fakePh) {
      for (const el of [mirror, fakePh]) {
        (el as HTMLElement).style.cssText = ""
      }
      mirror.textContent = ""
    }
    if (glow) { glow.style.cssText = "" }
    isClearingRef.current = false
  }, [wrapperRef, mirrorRef, placeholderRef, glowRef])

  const triggerClear = useCallback(
    (query: string, onDone?: () => void) => {
      const wrap   = wrapperRef.current
      const mirror = mirrorRef.current
      const fakePh = placeholderRef.current
      const glow   = glowRef.current
      if (!wrap || !mirror || !fakePh || !glow) return
      if (isClearingRef.current || !query) return

      isClearingRef.current = true

      // Populate mirror with NBSP-normalised text (gallery: .replace(/ /g, "\u00a0"))
      // eslint-disable-next-line react-compiler/react-compiler -- intentional imperative DOM mutation for animation
      mirror.textContent = query.replace(/ /g, "\u00a0")

      // Build gradient stack (must happen before we read wrap width from layout)
      const bg = buildLayers(wrap, mirror.textContent)

      // Read all timing/ease vars at call-time (gallery pattern)
      const peakAt  = readNum("--glow-peak-at",   0.15)
      const opacity = readNum("--glow-opacity",    0.42)
      const total   = readNum("--clear-dur",      1000)
      const outDur  = readNum("--clear-out-dur",   400)
      const inDur   = readNum("--clear-in-dur",    400)
      const outFly  = readNum("--clear-out-fly",    12)
      const inFly   = readNum("--clear-in-fly",     12)
      const blurPx  = readNum("--clear-blur",        2)
      const glowDly = readNum("--glow-delay",       50)
      const eOut = makeEase(readEase("--clear-out-ease", "cubic-bezier(0.22, 1, 0.36, 1)"))
      const eIn  = makeEase(readEase("--clear-in-ease",  "cubic-bezier(0.22, 1, 0.36, 1)"))

      // Flip state classes (gallery: remove has-value, add is-clearing)
      wrap.classList.remove("has-value")
      wrap.classList.add("is-clearing")

      // Set placeholder initial state — gallery uses opacity 0.9, not 0
      fakePh.style.transform = `translateY(-${inFly}px)`
      fakePh.style.opacity   = "0.9"
      fakePh.style.filter    = `blur(${blurPx}px)`

      // Prime glow
      glow.style.background = bg
      glow.style.opacity    = "0"

      // Cancel any previous frame
      if (rafRef.current !== undefined) cancelAnimationFrame(rafRef.current)

      const start = performance.now()

      // Single rAF loop for all three elements (exact gallery pattern)
      const tick = (now: number) => {
        const elapsed = now - start
        const p = Math.min(1, elapsed / total)

        // Mirror: fly DOWN + fade + blur
        const e = eOut(Math.min(1, elapsed / outDur))
        mirror.style.transform = `translateY(${(e * outFly).toFixed(1)}px)`
        mirror.style.opacity   = (1 - e).toFixed(3)
        mirror.style.filter    = `blur(${(e * blurPx).toFixed(1)}px)`

        // Placeholder: fly IN from above
        const pe = eIn(Math.min(1, elapsed / inDur))
        fakePh.style.transform = `translateY(${(-inFly + pe * inFly).toFixed(1)}px)`
        fakePh.style.opacity   = (0.9 + pe * 0.1).toFixed(3)
        fakePh.style.filter    = `blur(${(blurPx - pe * blurPx).toFixed(1)}px)`

        // Glow: rise → peak → fall envelope (starts after glowDly)
        let g = 0
        if (elapsed > glowDly) {
          const remaining = Math.max(1, total - glowDly)
          const gp = Math.min(1, (elapsed - glowDly) / remaining)
          g = gp < peakAt ? gp / peakAt : 1 - (gp - peakAt) / (1 - peakAt)
        }
        glow.style.opacity = (g * opacity).toFixed(3)

        if (p < 1) {
          rafRef.current = requestAnimationFrame(tick)
        } else {
          // Cleanup — exact gallery teardown
          // Clear the real input first so it doesn't flash when -webkit-text-fill-color resets
          const input = wrap.querySelector("input")
          if (input) input.value = ""
          wrap.classList.remove("is-clearing")
          for (const el of [mirror, fakePh]) {
            (el as HTMLElement).style.cssText = ""
          }
          mirror.textContent  = ""
          glow.style.opacity  = "0"
          glow.style.background = ""
          isClearingRef.current  = false
          onDone?.()
        }
      }

      rafRef.current = requestAnimationFrame(tick)
    },
    [wrapperRef, mirrorRef, placeholderRef, glowRef]
  )

  return { triggerClear, cancelClear }
}
