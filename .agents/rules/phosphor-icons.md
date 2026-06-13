---
trigger: always_on
---

# Phosphor Icons Must Use `Icon` Suffix

## The Rule
All icons imported from `@phosphor-icons/react` MUST use the `Icon` suffix in both import names and JSX usage. For example, `PlusIcon`, `FolderOpenIcon`, `PlayIcon` — never `Plus`, `FolderOpen`, `Play`.

## Rationale
The package `@phosphor-icons/react` exports icons with the `Icon` suffix. Importing without the suffix (e.g., `Plus`) triggers a deprecation warning and may break in a future version.

## Enforcement
- Use `import { PlusIcon } from "@phosphor-icons/react"` — not `import { Plus } from "..."`
- Render `<PlusIcon />` — not `<Plus />`
