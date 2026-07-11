# Auditor System Upgrade Plan

## Done
- Installed ESLint 10 + plugins (33 packages added)

## Remaining (needs edit permissions)

### 1. Create `eslint.config.js`

```js
import js from "@eslint/js"
import tseslint from "typescript-eslint"
import reactHooks from "eslint-plugin-react-hooks"
import reactCompiler from "eslint-plugin-react-compiler"
import sonarjs from "eslint-plugin-sonarjs"
import jsxA11y from "eslint-plugin-jsx-a11y"
import reactRefresh from "eslint-plugin-react-refresh"
import globals from "globals"

const baseConfig = tseslint.config(
  { ignores: ["build/**", "node_modules/**", ".react-router/**", "public/**"] },

  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,

  {
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },

  {
    files: ["**/*.{ts,tsx}"],

    plugins: {
      "react-hooks": reactHooks,
      "react-compiler": reactCompiler,
      sonarjs,
      "jsx-a11y": jsxA11y,
      "react-refresh": reactRefresh,
    },

    rules: {
      ...reactHooks.configs.recommended.rules,
      ...sonarjs.configs.recommended.rules,

      "react-compiler/react-compiler": "error",
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],

      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/prefer-readonly-parameter-types": "off",
      "@typescript-eslint/no-misused-promises": ["error", { checksVoidReturn: false }],
      "@typescript-eslint/restrict-template-expressions": "off",
      "@typescript-eslint/no-dynamic-delete": "off",
    },
  },

  {
    files: ["**/*.test.{ts,tsx}", "**/__tests__/**"],
    rules: {
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "sonarjs/no-duplicate-string": "off",
    },
  },
)

baseConfig.push({
  files: ["**/*.js", "**/*.mjs", "**/*.cjs"],
  ...tseslint.configs.disableTypeChecked,
})

export default baseConfig
```

### 2. Add lint script to `package.json`

Add to `"scripts"`:
```json
"lint": "eslint .",
"lint:fix": "eslint . --fix"
```

### 3. Integrate 21 rules into auditor-toolkit.md

Add Section 0 "Core Audit Rules" mapping each of the 21 rules to ESLint rules or manual checks:

| # | Rule | Automation | ESLint Rule / Toolkit Entry |
|---|------|-----------|---------------------------|
| 1 | AST dep mapping | `react-hooks/exhaustive-deps` | Errors on missing deps |
| 2 | Stale closure detection | `react-hooks/exhaustive-deps` | Toolkit 2.1, 2.2 |
| 3 | Zero linter bypasses | Manual audit only | Audit process check |
| 4 | Helper in closure | Manual refactor | Process guidance |
| 5-6 | useEffectEvent (removed) | N/A | Remove rules — API never shipped |
| 7 | Derived state | Manual review | Toolkit 2.3 |
| 8 | Invisible state → useRef | Manual review | Toolkit 2.9 |
| 9 | Inline objects in props | `react/jsx-no-constructed-context-values` | Toolkit 3.11 |
| 10 | Redundant useCallback | Manual review | Toolkit 2.6 |
| 11 | Context granularity | Manual review | Toolkit 3.9, 12.4 |
| 12 | URL-driven state | Manual review | Toolkit 4.5 |
| 13 | Server component fetching | N/A (SPA project) | Not applicable |
| 14 | Blocking await in render | Manual review | Process guidance |
| 15 | Query configs | Manual review | Process guidance |
| 16 | Swallowed errors | `@typescript-eslint/no-floating-promises` | Error-level rule |
| 17 | Subscription leaks | `react-hooks/exhaustive-deps` | Toolkit 2.11 |
| 18 | Hook composition | Manual review | Toolkit process guidance |
| 19 | useImperativeHandle | Manual review | Toolkit guidance |
| 20 | Component decoupling | `sonarjs/cognitive-complexity` | Toolkit 3.12, 11.4 |
| 21 | Domain co-location | Manual review | Toolkit 11.1 |

Remove rules 5 and 6 entirely (useEffectEvent never shipped in React 19). Remove or adapt rule 13 (SPA project, no RSCs).

### 4. Fix auditor-toolkit.md gaps

- Remove duplicate entries 4.5/4.6
- Add entries for: sonner toast patterns, Zod validation patterns, React Compiler-safe patterns
- Replace "manual review" with `Rule:` annotations referencing the 21-rule section where possible

### 5. Update wiring

- `AGENTS.md`: Add `npm run lint` to the auditor section instructions
- `.agents/skills/auditor/SKILL.md`: Add reference to Section 0 of toolkit
- Re-run `eslint .` to check for initial violations
