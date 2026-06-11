# AI Architecture & Hardening

Comprehensive map of the Stratum AI system (Quester), covering architecture, risks, and prioritized action items from the architecture audit and design grilling session.

---

## Architecture Overview

```
┌────────────────────────────────────────────────────────────────────┐
│                        USER INTERFACE LAYER                        │
│  ┌──────────────┐  ┌────────────┐  ┌───────────────┐              │
│  │ AIAssistant   │  │ AIChat     │  │ AIChat        │              │
│  │ Container     │  │ Panel      │  │ Composer      │              │
│  │ (draggable/   │  │ (3 tabs)   │  │ (textarea,    │              │
│  │  resizable)   │  │            │  │  @-mentions,  │              │
│  └──────┬───────┘  │ Chat │     │  │  voice toggle)│              │
│         │          │ Hist │     │  └───────┬───────┘              │
│         │          │ Info │     │          │                       │
│         │          └──────┴─────┘          │                       │
│         │                                  │                       │
│  ┌──────┴──────────────────────────────────┴───────┐              │
│  │           Floating Stepper (overlay)            │              │
│  │  ┌──── prev │ autoplay │ next │ exit ──────┐   │              │
│  │  │ explanation text with audio highlights    │   │              │
│  │  └──────────────────────────────────────────┘   │              │
│  └──────────────────────────────────────────────────┘              │
├────────────────────────────────────────────────────────────────────┤
│                       HOOK LAYER (app/hooks/ai/)                    │
│                                                                     │
│  useHomeViewer                                                      │
│    └── useAiAssistantSession                                        │
│          ├── documentFingerprint                                    │
│          └── useAiChatState                                         │
│                ├── useAiSpeechBridge                                │
│                │     ├── useTextToSpeech                            │
│                │     │     └── speech-engine.ts (Gemini TTS +       │
│                │     │          browser fallback)                   │
│                │     ├── useSpeechToText                            │
│                │     └── useAiStepper                               │
│                │           (step state machine, autoplay timer,     │
│                │            page turn coordination)                 │
│                ├── useAiMessages                                    │
│                │     ├── sendMessage()                              │
│                │     │     ├── exitStepper()                        │
│                │     │     ├── gatherChatContext() [see below]      │
│                │     │     ├── fetchGeminiContent()                 │
│                │     │     └── parse + save to IndexedDB            │
│                │     └── chat history CRUD                          │
│                ├── useAiHighlightResolver                           │
│                │     (DOM → canvas → fallback coordinate pipeline)  │
│                ├── useChatSessions                                  │
│                │     (create/switch/rename/delete sessions)         │
│                └── useAiHistoryDB                                   │
│                      (IndexedDB via Dexie)                          │
│                                                                     │
│  usePdfEmbeddings (standalone, triggered by document load)          │
│    ├── extract text (CONCURRENCY_LIMIT=10)                          │
│    ├── batch to Gemini embedding-001 (BATCH_SIZE=20, concurrency=3) │
│    └── store in IndexedDB vectorCache                               │
└────────────────────────────────────────────────────────────────────┘
├────────────────────────────────────────────────────────────────────┤
│                    CORE AI LIBRARY (app/lib/ai/)                     │
│                                                                     │
│  gemini-keys.ts     → Read VITE_GEMINI_API_KEY_1-10 + default       │
│  gemini-coordinator → Per-key RPM/TPM tracking, slot acquire,       │
│  .ts                   exponential backoff, key rotation on 429      │
│  gemini-client.ts   → fetchGeminiContent(), fetchGeminiEmbedding(),  │
│                       fetchGeminiEmbeddingsBatch()                  │
│  try-models.ts      → Cascade through model names on 404             │
│  quester-prompts.ts → buildPlannerPrompt(), buildAnswerSystemInst()  │
│  chat-context.ts    → gatherChatContext()                            │
│                       [semantic search → planner call → text fetch   │
│                        → screenshot render → context assembly]      │
├────────────────────────────────────────────────────────────────────┤
│                      PERSISTENCE (IndexedDB / Dexie)                 │
│                                                                     │
│  ChatMessage  │ sessionId, role, content, model, steps, sources     │
│  ChatSession  │ documentId, title, timestamps                       │
│  VectorCache  │ documentId, pageNumber, text, vector[384]           │
│  SpeechCache  │ text → audio Blob (no eviction)                     │
│  AppConfig    │ migration tracking                                  │
└────────────────────────────────────────────────────────────────────┘
├────────────────────────────────────────────────────────────────────┤
│                          DATA FLOW: sendMessage()                    │
│                                                                     │
│  1. User types question + optional page pins + voice input          │
│  2. exitStepper() (if active)                                       │
│  3. Save user message to IndexedDB                                  │
│  4. gatherChatContext():                                            │
│     a. searchVectors(query) → top 5 page numbers (cosine > 0.3)    │
│     b. Planner Gemini call (TOC + query) → pagesToFetch + reasoning │
│     c. Extract text from requested pages (PDF.js)                   │
│     d. Render requested pages to PNG (600px wide)                   │
│  5. Answerer Gemini call (system instruction + page text + images)  │
│  6. Parse JSON response                                             │
│  7. Handle requestPages/requestImage retry loops (max 2x)          │
│  8. Save AI response with model info, sources, steps                │
│  9. If steps: startStepper() or onSpeakResponse()                  │
└────────────────────────────────────────────────────────────────────┘
```

---

## Models & Modalities

| Capability | Models | Key Coordinator Modality |
|---|---|---|
| Chat (Planner) | `gemini-3.1-flash-lite`, `gemini-2.5-flash-lite` | `chat` (15 RPM, 1M TPM) |
| Chat (Answerer) | Same as Planner | `chat` |
| Embedding (single) | `gemini-embedding-001` | `embed` (15 RPM, 1M TPM) |
| Embedding (batch) | `gemini-embedding-001` | `embed` |
| TTS | `gemini-3.1-flash-tts-preview` → `gemini-2.5-flash-preview-tts` | `speech` (3 RPM, 50k TPM) |
| STT | `gemini-3.1-flash-lite` (multimodal audio input) | `chat` |
| Fallback TTS | Browser `SpeechSynthesisUtterance` | N/A |

---

## Identified Risks & Action Items

### P0 — Must Fix Before Widespread Use

| # | Risk | Area | Impact | Fix |
|---|---|---|---|---|
| **R1** | **TTS Blob URL memory leak** | `speech-engine.ts` | Browser OOM during long TTS sessions. Object URLs in `audioCache` Map are never revoked. | Convert to LRU cache (max 50 entries). Revoke blob URLs on eviction. Also clean up `preload()` queue. |
| **R2** | **Prompt injection** | `quester-prompts.ts`, `use-ai-messages.ts` | User can override system instructions, exfiltrate document text, or make Quester ignore constraints. No input sanitization, guardrails, or classifiers. | Add input sanitization (strip system prompt override patterns), implement a safety classifier call or validation step, or at minimum add a pre-prompt that reinforces system boundary. |

### P1 — Should Fix Before Launch

| # | Risk | Area | Impact | Fix |
|---|---|---|---|---|
| **R3** | **All-keys-deadlocked UX** | `gemini-coordinator.ts` | App appears frozen for up to 60s with no feedback when all keys hit rate limits. | Expose coordinator cooldown state as reactive state. Show banner: "All API keys rate-limited. Retrying in N seconds..." |
| **R4** | **Unbounded IndexedDB growth** | `db.ts`, `use-pdf-embeddings.ts` | Vectors, speech cache, and chat messages accumulate forever. Gigs of blobs possible. | Add LRU eviction by document fingerprint. Delete vector/speech cache for closed documents beyond a limit (e.g., 10 docs). Cap speech cache at N entries. |
| **R5** | **Parser errors masquerade as server errors** | `use-ai-messages.ts` | JSON parse failures show "server error" message instead of "AI returned malformed response" — confusing and hides signal. | Differentiate parse errors from API errors. If HTTP 200 but JSON parse fails, display raw text fallback and log the parse failure. |
| **R6** | **No offline degradation path** | `chat-context.ts`, app root | All AI features silently fail when offline. Generic spinner forever. | Add online/offline detection. Show clear "AI requires internet" state with reconnect button. |

### P2 — Fix After Launch

| # | Risk | Area | Impact | Fix |
|---|---|---|---|---|
| **R7** | **WebGL highlight coordinate drift** | `use-ai-highlight-resolver.ts` | Highlight overlay drifts from actual text when 3D camera is tilted, zoomed, or page is bent. | Lock camera to orthographic flat view during stepper. Or project 3D mesh coordinates to 2D screen space using WebGL projection matrix. |
| **R8** | **Multi-tab coordinator fights itself** | `gemini-coordinator.ts` | Two browser tabs each track RPM/TPM independently, causing mutual 429s on shared keys. | Use `BroadcastChannel` or `SharedWorker` to coordinate rate-limit state across tabs. |
| **R9** | **No eval harness or contract tests** | `quester-prompts.test.ts` | A Gemini model update that changes JSON output format breaks stepper/highlights silently. | Add JSON schema chaos tests (malformed output hardening). Add prompt snapshot tests. Add contract tests that validate the expected response shape. |
| **R10** | **Planner double-trip for small docs** | `chat-context.ts` | Sub-15-page docs still go through planner call unnecessarily. | Skip planner when total pages ≤ 15. Dump straight into answerer context. |
| **R11** | **Multi-modal context silently dropped** | `chat-context.ts` | `renderPageToPng` failures (OOM, canvas error) silently drop image context. Answerer lacks visual info. | Surface render failures in the UI ("Could not render page X for visual context") and add to message sources. |
| **R12** | **No circuit breaker on cost** | All AI modules | BYOK users can accidentally burn through quota with runaway queries. No per-session or per-hour token cap. | Add a soft token budget per session (configurable, e.g., 500k tokens per hour). When exceeded, warn user and offer to wait or switch key. |
| **R13** | **QuotaExceededError from IndexedDB** | `db.ts`, storage hooks | Browser storage quota full — all writes silently fail. Chat history, vectors, speech stop saving. | Catch `QuotaExceededError` in storage operations. Evict oldest entries. Show storage warning in UI. |
| **R14** | **Background tab throttling** | `use-ai-stepper.ts`, `speech-engine.ts` | `setTimeout` and `AudioContext` throttled in background tabs. Stepper autoplay and TTS drift or desync. | Use `Page Visibility API` to pause stepper autoplay and TTS when tab is backgrounded. Resume on return. |

---

## ADRs Created

| ADR | Location |
|---|---|
| 0001 — Exclusive Gemini Provider | `docs/adr/0001-exclusive-gemini-provider.md` |
| 0002 — Planner → Answerer Two-Phase Architecture | `docs/adr/0002-planner-answerer-two-phase.md` |
| 0003 — Bring-Your-Own-Key with Client-Side Keys | `docs/adr/0003-bring-your-own-key.md` |
| 0004 — AI Context Decoupled from Navigation | `docs/adr/0004-ai-context-decoupled-from-navigation.md` |

---

## File Map

| Path | Role |
|---|---|
| `app/lib/ai/gemini-keys.ts` | Key loading from env vars |
| `app/lib/ai/gemini-coordinator.ts` | Rate-limit-aware key manager |
| `app/lib/ai/gemini-client.ts` | API client (chat, embed, batch embed) |
| `app/lib/ai/try-models.ts` | Model fallback chain |
| `app/lib/ai/quester-prompts.ts` | Planner + Answerer prompt builders |
| `app/lib/ai/chat-context.ts` | Multi-modal context assembler |
| `app/lib/speech/speech-engine.ts` | Gemini TTS + caching |
| `app/hooks/ai/use-ai-assistant-session.ts` | Top-level session hook |
| `app/hooks/ai/use-ai-chat-state.ts` | Central state orchestrator |
| `app/hooks/ai/use-ai-messages.ts` | Message lifecycle |
| `app/hooks/ai/use-ai-stepper.ts` | Stepper state machine |
| `app/hooks/ai/use-ai-speech-bridge.ts` | Speech + stepper coordination |
| `app/hooks/ai/use-ai-highlight-resolver.ts` | Highlight coordinate resolution |
| `app/hooks/ai/use-ai-history-db.ts` | IndexedDB CRUD for history |
| `app/hooks/ai/use-chat-sessions.ts` | Session management |
| `app/hooks/ai/use-ai-page-suggestions.ts` | @-mention suggestions |
| `app/hooks/ai/use-pdf-embeddings.ts` | Embedding indexer + search |
| `app/hooks/use-text-to-speech.ts` | TTS React hook |
| `app/hooks/use-speech-to-text.ts` | STT React hook |
| `app/components/viewer/ai/ai-assistant-container.tsx` | Container |
| `app/components/viewer/ai/ai-chat-panel.tsx` | Main panel (3 tabs) |
| `app/components/viewer/ai/ai-chat-header.tsx` | Header |
| `app/components/viewer/ai/ai-chat-messages.tsx` | Message display |
| `app/components/viewer/ai/ai-chat-composer.tsx` | Input composer |
| `app/components/viewer/ai/ai-chat-stepper.tsx` | In-panel stepper |
| `app/components/viewer/ai/floating-stepper.tsx` | Overlay stepper |
| `app/components/viewer/ai/ai-chat-listening-panel.tsx` | Voice recording UI |
| `app/components/viewer/ai/ai-chat-quick-actions.tsx` | Summary/outline actions |
| `app/components/viewer/ai/audio-highlight-text.tsx` | Word-sync TTS display |
| `app/components/viewer/ai/ai-chat-types.ts` | TypeScript interfaces |
| `app/lib/db.ts` | Dexie schema |
