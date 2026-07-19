import js from "@eslint/js"
import { defineConfig } from "eslint/config"
import tseslint from "typescript-eslint"
import eslintReact from "@eslint-react/eslint-plugin"
import reactCompiler from "eslint-plugin-react-compiler"
import sonarjs from "eslint-plugin-sonarjs"
import jsxA11y from "eslint-plugin-jsx-a11y"
import reactRefresh from "eslint-plugin-react-refresh"
import importX from "eslint-plugin-import-x"
import unicorn from "eslint-plugin-unicorn"

import globals from "globals"
import localRules from "./eslint-local-rules.js"

const config = defineConfig([
  { ignores: [".agents/**", "build/**", "node_modules/**", ".react-router/**", "public/**", "app/lib/stratum-engine-legacy.js", "app/lib/stratum-engine-legacy.css", "scripts/generate-pwa-icons.mjs"] },

  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,

  {
    linterOptions: {
      reportUnusedDisableDirectives: "warn",
    },

    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },

  {
    files: ["**/*.{ts,tsx}"],

    plugins: {
      ...eslintReact.configs["recommended-type-checked"].plugins,
      "react-compiler": reactCompiler,
      sonarjs,
      "jsx-a11y": jsxA11y,
      "react-refresh": reactRefresh,
      "import-x": importX,
      "unicorn": unicorn,
      "local-rules": localRules,
    },

    settings: eslintReact.configs["recommended-type-checked"].settings,

    rules: {
      ...eslintReact.configs["recommended-type-checked"].rules,
      ...sonarjs.configs.recommended.rules,

      "react-compiler/react-compiler": "error",
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],

      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "sonarjs/unused-import": "off",
      "sonarjs/no-unused-vars": "off",
      "sonarjs/prefer-read-only-props": "off",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/prefer-readonly-parameter-types": "off",
      "@typescript-eslint/no-misused-promises": ["error", { checksVoidReturn: false }],
      "@typescript-eslint/restrict-template-expressions": "off",
      "@typescript-eslint/no-dynamic-delete": "off",

      "max-lines": ["warn", { max: 500, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["warn", { max: 150, skipBlankLines: true, skipComments: true }],
      "max-depth": ["warn", { max: 4 }],
      "max-params": ["warn", { max: 4 }],

      "local-rules/no-restricted-disable": "error",
      "no-restricted-syntax": ["error",
        { message: "Avoid useImperativeHandle. Use props + callbacks instead.", selector: "CallExpression[callee.name='useImperativeHandle']" },
        { message: "Use node.dataset instead of hasAttribute('data-...')", selector: "CallExpression[callee.property.name='hasAttribute'][arguments.0.value=/^data-/]" },
        { message: "Use node.dataset instead of getAttribute('data-...')", selector: "CallExpression[callee.property.name='getAttribute'][arguments.0.value=/^data-/]" },
      ],

      "local-rules/no-derived-state-in-effect": "error",
      "local-rules/no-invisible-state": "error",
      "local-rules/no-redundant-usecallback-native": "error",
      "local-rules/no-phosphor-without-icon-suffix": "error",
      "local-rules/prefer-readonly-props": "error",

      "sonarjs/no-useless-catch": "error",

      "@typescript-eslint/consistent-type-imports": ["error", {
        prefer: "type-imports",
        fixStyle: "inline-type-imports",
      }],

      // Web API leak detection — promote to error
      "@eslint-react/web-api-no-leaked-event-listener": "error",
      "@eslint-react/web-api-no-leaked-fetch": "error",
      "@eslint-react/web-api-no-leaked-interval": "error",
      "@eslint-react/web-api-no-leaked-timeout": "error",
      "@eslint-react/web-api-no-leaked-intersection-observer": "error",
      "@eslint-react/web-api-no-leaked-resize-observer": "error",

      // React 19 migration — promote to error
      "@eslint-react/no-forward-ref": "error",
      "@eslint-react/no-context-provider": "error",
      "@eslint-react/no-use-context": "error",
      "@eslint-react/dom-no-use-form-state": "error",

      // Naming conventions — promote to error
      "@eslint-react/naming-convention-context-name": "error",
      "@eslint-react/naming-convention-ref-name": "error",
      "@eslint-react/naming-convention-id-name": "error",

      // JSX quality — promote to error
      "@eslint-react/jsx-no-key-after-spread": "error",
      "@eslint-react/jsx-no-leaked-dollar": "error",
      "@eslint-react/jsx-no-leaked-semicolon": "error",
      "@eslint-react/jsx-no-useless-fragment": "warn",

      // X rules — promote to error
      "@eslint-react/error-boundaries": "error",
      "@eslint-react/no-nested-component-definitions": "error",
      "@eslint-react/no-array-index-key": "error",
      "@eslint-react/no-missing-key": "error",
      "@eslint-react/no-unstable-context-value": "warn",
      "@eslint-react/no-leaked-conditional-rendering": "error",
      "@eslint-react/purity": "warn",
      "@eslint-react/set-state-in-render": "error",

      // Disable rules where local rules are more precise
      "@eslint-react/set-state-in-effect": "off",
      "@eslint-react/no-use-state": "off",

      // Console hygiene — warn for stray log/info, allow intentional diagnostics
      "no-console": ["warn", { allow: ["warn", "error", "debug"] }],

      "no-negated-condition": "error",
      "no-restricted-globals": [
        "error",
        { "name": "parseInt", "message": "Use Number.parseInt instead." },
        { "name": "parseFloat", "message": "Use Number.parseFloat instead." },
        { "name": "isNaN", "message": "Use Number.isNaN instead." },
        { "name": "isFinite", "message": "Use Number.isFinite instead." }
      ],

      // Unicorn — AI-friendly best-practice rules
      "unicorn/better-regex": "error",
      "unicorn/catch-error-name": "error",
      "unicorn/error-message": "error",
      "unicorn/no-instanceof-array": "error",
      "unicorn/no-lonely-if": "error",
      "unicorn/no-typeof-undefined": "error",
      "unicorn/prefer-date-now": "error",
      "unicorn/prefer-includes": "error",
      "unicorn/prefer-number-properties": "error",
      "unicorn/prefer-optional-catch-binding": "error",
      "unicorn/prefer-string-replace-all": "error",
      "unicorn/prefer-string-slice": "error",
      "unicorn/prefer-dom-node-dataset": "error",
      "unicorn/throw-new-error": "error",

      // Unicorn — warnings (useful patterns, too many violations to error)
      "unicorn/consistent-function-scoping": "warn",
      "unicorn/no-abusive-eslint-disable": "warn",
      "unicorn/no-for-each": "warn",
      "unicorn/no-for-loop": "warn",
      "unicorn/no-object-as-default-parameter": "warn",
      "unicorn/prefer-dom-node-append": "warn",
      "unicorn/prefer-dom-node-remove": "warn",
    },
  },

  {
    files: ["app/components/viewer/ai/**/*.{ts,tsx}", "app/hooks/ai/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-globals": [
        "error",
        { "name": "window", "message": "Use globalThis instead." },
        { "name": "parseInt", "message": "Use Number.parseInt instead." },
        { "name": "parseFloat", "message": "Use Number.parseFloat instead." },
        { "name": "isNaN", "message": "Use Number.isNaN instead." },
        { "name": "isFinite", "message": "Use Number.isFinite instead." }
      ],
    },
  },

  {
    files: ["**/*.test.{ts,tsx}", "**/__tests__/**"],
    rules: {
      "no-console": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "sonarjs/no-duplicate-string": "off",
      "max-lines": "off",
      "max-lines-per-function": "off",
      "max-params": "off",
      "@eslint-react/exhaustive-deps": "off",
      "no-restricted-globals": [
        "error",
        { "name": "parseInt", "message": "Use Number.parseInt instead." },
        { "name": "parseFloat", "message": "Use Number.parseFloat instead." },
        { "name": "isNaN", "message": "Use Number.isNaN instead." },
        { "name": "isFinite", "message": "Use Number.isFinite instead." }
      ],
    },
  },

  {
    files: ["app/hooks/**/*.{ts,tsx}", "app/components/viewer/ai/**/*.{ts,tsx}"],
    rules: {
      "local-rules/no-invisible-state": "off",
    },
  },


  {
    files: ["app/components/viewer/**/*.{ts,tsx}", "app/hooks/viewer/**/*.{ts,tsx}"],
    rules: {
      "import-x/no-restricted-paths": ["error", {
        zones: [
          { target: "app/hooks/ai", from: "app/components/viewer" },
          { target: "app/hooks/ai", from: "app/hooks/viewer" },
          { target: "app/hooks/viewer", from: "app/hooks/ai" },
          { target: "app/hooks/viewer", from: "app/components/viewer" },
          { target: "app/components/viewer", from: "app/hooks/ai" },
          { target: "app/components/viewer", from: "app/lib/ai" },
        ],
      }],
    },
  },

  {
    files: ["app/components/ui/**"],
    rules: {
      "react-refresh/only-export-components": "off",
      "max-lines": "off",
      "max-lines-per-function": "off",
    },
  },

  {
    files: ["app/lib/stratum-engine.ts", "app/lib/stratum-globals.ts", "app/lib/stratum-engine-wrapper.ts", "app/lib/stratum-engine-adapter.ts", "app/lib/legacy-search.ts", "app/hooks/use-stratum-viewer.ts", "app/hooks/viewer/use-search-operations.ts", "app/hooks/viewer/engine/pdf-search.ts", "app/hooks/viewer/engine/pdf-text-matching.ts", "app/hooks/viewer/engine/pdf-highlight.ts"],
    rules: {
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unnecessary-type-assertion": "off",
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/no-confusing-void-expression": "off",
      "@typescript-eslint/no-unnecessary-condition": "off",
      "sonarjs/no-dead-store": "off",
    },
  },
])

config.push({
  files: ["**/*.js", "**/*.mjs", "**/*.cjs"],
  ...tseslint.configs.disableTypeChecked,
})

export default config
