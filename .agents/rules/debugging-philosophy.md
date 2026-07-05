# Debugging Philosophy

## Golden Rule
A fix can be correct AND insufficient. When a correct fix doesn't resolve symptoms, you fixed a symptom at a shallower layer. Dig deeper.

## Core Loop
1. **Trace the full data flow end-to-end** — user action to pixel. List every transformation. Bug lives at one arrow.
2. **Identify what makes each mode/path different** — 3D works but 2D doesn't? The difference IS the bug.
3. **Capture existing pipeline data** before constructing a new query. If data already flows through a callback, store it.
4. **Prefer direct references over DOM queries** — a callback reference is immune to selector fragility, CSS transforms, layout offsets.

## Hierarchy of Reliability
1. Direct reference from callback/data flow
2. DOM query for the same element
3. Parent container + calculated offset
4. Guess

## Unlock Question
**"Why does it work in mode A but not mode B?"** — comparing pipelines reveals the wrong assumption.

## When Fix Doesn't Work
Don't iterate the same layer (better selectors). Ask "what else could still be broken?" and examine the next arrow in the data flow.

## Known Radix Pitfalls

### Select inside Dialog closes on interaction
When a `<Select>` (or any popover/combobox) is used inside `<Dialog>`, clicking a Select option fires `pointerdown` on the option → propagates to the dialog overlay → triggers `onPointerDownOutside` → closes the dialog before the selection registers.

**Fix:** Add a capture-phase `pointerdown` listener that checks for an open select-content in the DOM, and block `onPointerDownOutside` when one is found:
```tsx
const hasOpenDropdownRef = React.useRef(false)
React.useEffect(() => {
  const handler = () => {
    hasOpenDropdownRef.current = !!document.querySelector(
      '[data-slot="select-content"][data-state="open"]'
    )
  }
  document.addEventListener("pointerdown", handler, { capture: true })
  return () => document.removeEventListener("pointerdown", handler, { capture: true })
}, [])

<DialogContent onPointerDownOutside={(e) => {
  if (hasOpenDropdownRef.current) e.preventDefault()
}}>
```

This applies to any Radix popover (Select, Popover, Combobox, DropdownMenu) nested inside Dialog.
