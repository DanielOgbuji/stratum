---
name: auditor
description: >
  Comprehensive React + TypeScript anti-pattern reference for code reviews,
  refactoring, and architecture discussions. Use when reviewing PRs, discussing
  refactoring, or auditing architecture decisions. Invoke with "load auditor
  skill", "run auditor", or "use auditor toolkit".
---

# Auditor

## Quick start

Read the full reference file, then jump to the relevant category:

`read .agents/rules/auditor-toolkit.md`

## Categories & line ranges

| # | Category | Description |
|---|----------|-------------|
| 0 | Core Audit Rules & Enforcement | 21-rule process checklist (start here) |
| 1 | TypeScript Type System | `any`, assertions, null handling, generics |
| 2 | React Hooks & Lifecycle | deps, stale closures, useActionState, Compiler |
| 3 | React Component Design | FC typing, keys, memo, context misuse |
| 4 | React Router v7 (SPA) | navigation, loaders, HydrateFallback |
| 5 | shadcn/ui v0.2 + Radix | imports, asChild, variants, sonner |
| 6 | Tailwind CSS v4 | @theme, OKLCH, @apply, dark mode |
| 7 | Dexie + OPFS Storage | bulk operations, indexes, eviction |
| 8 | PWA / Service Workers | update handling, caching, cleanup |
| 9 | Motion v12 | LazyMotion, GPU props, reduced motion |
| 10 | Testing (Vitest + RTL) | queries, userEvent, mocking |
| 11 | Architecture & Organization | feature-first, barrels, complexity |
| 12 | Performance & Bundle | lazy loading, vendor splitting, context |

Section 0 ("Core Audit Rules & Enforcement") provides a 21-rule process checklist mapped to automated lint rules and manual checks — start here.
Every entry follows **Bad → Good → Why → Rule** format.

## Usage

1. **Code review**: load the file, scan the relevant category(ies) before reviewing
2. **Refactoring**: load the file, filter to the category of the module you're changing
3. **Architecture**: reference patterns when proposing structural changes
4. **Audit**: walk through all categories systematically

Each entry is independently readable. No need to read top-to-bottom.

---

## Auditor Agent Workflow

When asked to audit or review code, follow this ordered process:

### Phase 1 — Automated Scan (2 minutes)

```bash
# 1. Run the linter — catches ~22 of the 25 rules automatically
npm run lint

# 2. Check specific categories from the output against Section 0
#    - Errors marked ✅ Automated in Section 0 are already caught
#    - @eslint-react/web-api-no-leaked-* catches resource leaks (rule #17)
#    - @eslint-react/naming-convention-* catches naming issues (rule #22)
#    - @eslint-react/no-forward-ref, no-context-provider, no-use-context catch React 19 migration (rule #25)
#    - local-rules/* flag invisible state, derived state, redundant useCallback

# 3. Run type check for compiler-level issues
npm run typecheck
```

### Phase 2 — Targeted Category Review (per file)

For each file in the diff or audit scope:

1. Look up the file's concern in the **Categories** table above
2. Read the relevant section from `.agents/rules/auditor-toolkit.md`  
3. Check each anti-pattern entry against the file's code
4. For entries where `Rule:` says `manual review`, apply human judgment:

| Manual Rule | What to check |
|-------------|--------------|
| **4** — Helper-in-closure | Is the helper used outside this one effect? If not, move it in |
| **11** — Context granularity | Does this context bundle fast-changing + static values? Split it |
| **12** — URL-driven state | Could this filter/tab be a search param instead of local state? |
| **15** — Query consolidation | Are query keys scattered or centralized? |
| **18** — Hook composition | Do three primitive hooks do one job better as a compound hook? |
| **6** — Optimistic UI | Could this manual rollback pattern use `useOptimistic` instead? |

### Phase 3 — Architecture Check

Cross-reference `eslint.config.js` restricted paths to verify feature isolation:

- `app/components/viewer/` should not import from `app/hooks/ai/` or `app/lib/ai/`
- `app/hooks/viewer/` should not import from `app/hooks/ai/`
- Shared code lives in `app/components/ui/`, `app/types/`, `app/lib/` (non-engine)

### Phase 4 — Report

Summarize findings as:

```
## Audit: <scope>

### Automated (fixed or clean)
- @eslint-react/rules-of-hooks: 0 violations
- @eslint-react/web-api-no-leaked-*: 0 violations
- @eslint-react/naming-convention-*: 0 violations
- @eslint-react/no-forward-ref: 0 violations (React 19 migration)
- local-rules/no-invisible-state: 3 warnings (use-viewer-session.ts)
- max-lines: home.tsx (638 > 300) — split recommendation

### Manual review findings
- Rule 4 (helper-in-closure): viewer-engine.ts:42 — `fetchPage()` used only in one effect, move inside
- Rule 11 (context granularity): theme-context.tsx bundles user + theme + locale — split
- Rule 6 (optimistic UI): message-list.tsx — manual rollback pattern could use `useOptimistic`

### Architecture
- import-x/no-restricted-paths: clean, no cross-feature leaks
```
