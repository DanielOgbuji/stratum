# Bring-Your-Own-Key with Client-Side API Keys

Users must provide their own Gemini API keys to use AI features. The app ships with 10 developer keys (VITE_GEMINI_API_KEY_1-10) for development/demo purposes, but any public deployment will have those keys harvested from browser devtools within hours. This is intentional: the product is a client-side-only viewer with no backend, so there is no server to hold secrets. Users who want AI features add their own keys in any quantity. A `GeminiKeyCoordinator` manages up to N keys with per-key RPM/TPM tracking and automatic rotation on 429 errors.

**Status:** accepted

**Considered Options:**
- **Backend proxy holding keys:** Rejected — adds server cost, auth complexity, and deployment friction. The product is designed as a self-contained static app.
- **Single shared key (service-owned):** Rejected — abuse risk and cost exposure. BYOK shifts cost to the user.
- **No keys (free model via browser API):** Rejected — no browser AI API matches Gemini's document understanding quality.

**Consequences:**
- Users must configure their own API keys — a barrier to entry for non-technical users.
- Keys are visible in browser storage and network requests. Users must trust their own key security.
- The coordinator's slot-acquisition loop with exponential backoff prevents cascading failures but can appear frozen (up to 60s) when all keys are simultaneously rate-limited. A UI status indicator for coordinator state is needed.
- Multi-tab isolation: each browser tab runs its own coordinator instance, so two tabs will 429 each other on the same keys. A SharedWorker or BroadcastChannel-based coordinator would fix this.
