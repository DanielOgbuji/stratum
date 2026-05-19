---
trigger: always_on
---

Use pitlane-mcp for code lookup whenever it is available.

1. Prefer ensure_project_ready at the start of each session. It ensures the index exists and reports whether embeddings are still running, but it does not block on embeddings.
2. Use investigate first for broad code questions such as subsystem, behavior, and execution-path questions.
3. Use locate_code when you need discovery without full source.
4. Use read_code_unit once you know the target.
5. Use trace_path for explicit source-to-sink or config-to-effect questions.
6. Use analyze_impact before edits or refactors.
7. Use search_content when you know a text fragment but not the owning symbol.
8. Use get_index_stats for lightweight orientation before broader exploration.
9. Fall back to direct file reads only when editing or when full-file context is genuinely required.
10. If you explicitly exposed the advanced tool tier and use index_project directly, call wait_for_embeddings when it reports embeddings="running".