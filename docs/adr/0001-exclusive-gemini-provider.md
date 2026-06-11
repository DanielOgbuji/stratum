# Exclusive Gemini Provider for AI Stack

The entire AI system (chat, embeddings, TTS, STT) uses Google Gemini exclusively with no abstraction layer for swapping providers. This was a deliberate bet on Gemini's unique capabilities — 1M+ token context, native TTS with math/LaTeX, multimodal understanding, and embedding — rather than a generic LLM wrapper. The cost is provider lock-in: if Gemini deprecates models, changes pricing, or has a regional outage, the full AI stack is down. We accept this because (a) the product is client-side BYOK so each user brings their own API keys, (b) changing providers would mean rebuilding prompt chains and model-specific features (native TTS, multimodal planner), and (c) we want to "perfect" the Gemini integration before considering alternatives.

**Status:** accepted

**Considered Options:**
- **Abstracted provider interface (Gemini + Anthropic/Ollama fallback):** Rejected because model-specific prompt engineering, multimodal handling, and TTS would need duplicated implementations for each provider. The abstraction itself would be large and brittle.
- **Local models via Ollama/WebLLM:** Rejected because browser-based local models cannot match Gemini's quality for document reasoning, TTS, or embedding accuracy.

**Consequences:**
- Prompts, response parsing, and tool-use logic are tightly coupled to Gemini's JSON output format and model behavior.
- TTS can use Gemini's native audio output (voice "Puck") instead of stitching together separate STT/TTS providers.
- Embedding pipeline uses `gemini-embedding-001` exclusively — no fallback embedding model.
- A Gemini outage or deprecation blocks all AI features until resolved.
