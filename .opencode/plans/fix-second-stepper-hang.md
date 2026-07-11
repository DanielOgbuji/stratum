# Fix: Second Stepper Browser Hang

## Root Cause

Three correlated bugs that compound during the step 0→1 transition:

### 1. `speak` function recreates on every speech start (cascading effect storm)

In `app/hooks/use-text-to-speech.ts`, `speak` depends on `speakingText` (line 282). When speech starts, `setSpeakingText(text)` changes `speakingText`, which recreates `speak`. This propagates through `useAiSpeechBridge.handleSpeak` → `useAiStepper`'s `speak` prop → the Process-and-Load effect re-runs (line 203 has `speak` in deps). While the `lastSpokenStepIndexRef.current` guard prevents re-calling `speak`, the re-render cascade adds latency during the narrow window when page navigation is also in progress.

### 2. `setupAudioProgress` timer leak

`setupAudioProgress` (line 161) sets `audio.onended = stopTimer`, but both `playFromUrl` (line 201) and the Gemini synthesis path (line 252) **override** `onended` without calling `stopTimer`. The orphaned `setInterval(updateProgress, 50)` runs forever on every `speak()` call, accumulating and triggering unnecessary `setSpeakingCharIndex()` calls.

### 3. `isPageTurning` missing from Process-and-Load effect deps

In `app/hooks/ai/use-ai-stepper.ts`, the effect at line 153 depends on `[steps, currentStepIndex, currentPage, ...]` but **not** `isPageTurning`. When step 1 triggers `setIsPageTurning(true)`, the effect doesn't re-run when `isPageTurning` later becomes `false` (via 2s timeout). Speech for step 1 is delayed until `currentPage` updates, creating a window where the stepper appears stuck.

## Fixes

### File 1: `app/hooks/use-text-to-speech.ts`

**A. Add ref for `speakingText` to stabilize `speak` function**

After line 25 (`const speakRequestRef = useRef(0)`), add:
```typescript
const speakingTextRef = useRef<string | null>(null)
```

After the existing `useEffect` at line 27-29, add a sync effect:
```typescript
useEffect(() => {
  speakingTextRef.current = speakingText
}, [speakingText])
```

**B. Use ref in `speak` toggle check (line 132)**

Change:
```typescript
if (speakingText === text) {
```
To:
```typescript
if (speakingTextRef.current === text) {
```

**C. Remove `speakingText` from `speak` deps (line 282)**

Change:
```typescript
[speakLocalFallback, speakingText, stopSpeaking]
```
To:
```typescript
[speakLocalFallback, stopSpeaking]
```

**D. Fix timer leak in `setupAudioProgress`**

Use a ref for the progress timer so it can be cleared from outside:

Change `setupAudioProgress` (lines 161-191) to:
```typescript
const progressTimerRef = useRef<number | null>(null)

const setupAudioProgress = (audio: HTMLAudioElement) => {
  setSpeakingCharIndex(0)
  audio.preload = "auto"

  const updateProgress = () => {
    if (audio.duration && currentRequestId === speakRequestRef.current) {
      const index = Math.floor((audio.currentTime / audio.duration) * cleanText.length)
      setSpeakingCharIndex(index)
    }
  }

  audio.onplay = () => {
    if (progressTimerRef.current === null) {
      progressTimerRef.current = window.setInterval(updateProgress, 50)
    }
  }

  const stopTimer = () => {
    if (progressTimerRef.current !== null) {
      clearInterval(progressTimerRef.current)
      progressTimerRef.current = null
    }
  }

  audio.onpause = stopTimer
  audio.onended = stopTimer
  audio.onerror = stopTimer
  audio.ontimeupdate = updateProgress
}
```

**E. Fix timer leak in `playFromUrl` `onended` handler (lines 201-208)**

Change to call `stopTimer` via `progressTimerRef`:
```typescript
audio.onended = () => {
  if (progressTimerRef.current !== null) {
    clearInterval(progressTimerRef.current)
    progressTimerRef.current = null
  }
  audioRef.current = null
  clearAllSpeechStates()
  if (optionsRef.current?.onSpeakEnd) {
    optionsRef.current.onSpeakEnd()
  }
  resolve(true)
}
```

**F. Fix timer leak in Gemini synthesis path `onended` handler (lines 252-258)**

Same pattern:
```typescript
audio.onended = () => {
  if (progressTimerRef.current !== null) {
    clearInterval(progressTimerRef.current)
    progressTimerRef.current = null
  }
  audioRef.current = null
  clearAllSpeechStates()
  if (optionsRef.current?.onSpeakEnd) {
    optionsRef.current.onSpeakEnd()
  }
}
```

### File 2: `app/hooks/ai/use-ai-stepper.ts`

**A. Add `isPageTurning` to the Process-and-Load effect deps (line 203)**

Change:
```typescript
}, [steps, currentStepIndex, currentPage, pageCount, speechEnabled, onPageSelect, speak])
```
To:
```typescript
}, [steps, currentStepIndex, currentPage, pageCount, speechEnabled, onPageSelect, speak, isPageTurning])
```

## Verification

After applying these fixes:
1. Run `npm test` to ensure existing tests pass
2. Manually test the stepper flow: play the response, verify step 0→1 transition speaks immediately after audio ends, without delay or hang
3. Confirm the Audio tab in DevTools shows no orphaned `setInterval` timers
