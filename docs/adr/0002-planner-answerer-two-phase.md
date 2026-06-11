# Planner → Answerer Two-Phase Query Architecture

Every user question triggers two sequential Gemini calls: (1) a **Planner** call (temperature 0.1) that receives only the document's table-of-contents outline and decides which pages are relevant, then (2) an **Answerer** call (temperature 0.4) that receives the full page text + screenshots of the planner-identified pages and generates the final answer. This adds 3-6s latency per query compared to a single-call approach, but it exists because (a) client-side rendering limits — we cannot render 1000 PDF pages to PNG for multimodal context in a browser, (b) token-per-minute rate limits on Gemini keys (1M TPM) would be exhausted by dumping full documents, and (c) narrow context improves JSON schema adherence and exact highlight matching. The planner retrieves at most 15 pages per query.

**Status:** accepted

**Considered Options:**
- **Single call with full document context:** Rejected — 1M+ token prompts exhaust TPM limits, browser cannot render 1000 pages to PNG, and "needle in haystack" retrieval degrades answer quality.
- **Single call with TOC-only context (no planner):** Rejected — without page text the answer lacks specifics; we would still need a second call for details.
- **Semantic-search-only retrieval (skip planner, use embedding scores directly):** Rejected — embeddings alone cannot capture complex multi-page document structure or decide when screenshots are needed (e.g., math formulas require visual context).

**Consequences:**
- Every query costs 2x API calls. For documents under 15 pages, the planner is redundant and could be skipped as an optimization.
- Planner routing could be cached per query hash to avoid repeated planner calls for similar questions.
- The answerer receives a hard cap of 15 pages, which may miss context for questions spanning 20+ pages.
