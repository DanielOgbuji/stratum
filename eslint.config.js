import js from "@eslint/js"
import tseslint from "typescript-eslint"
import reactHooks from "eslint-plugin-react-hooks"
import reactCompiler from "eslint-plugin-react-compiler"
import sonarjs from "eslint-plugin-sonarjs"
import jsxA11y from "eslint-plugin-jsx-a11y"
import reactRefresh from "eslint-plugin-react-refresh"
import importX from "eslint-plugin-import-x"

import globals from "globals"
import localRules from "./eslint-local-rules.js"

const config = tseslint.config(
  { ignores: [".agents/**", "build/**", "node_modules/**", ".react-router/**", "public/**", "app/lib/stratum-engine-legacy.js", "app/lib/stratum-engine-legacy.css", "scripts/generate-pwa-icons.mjs"] },

  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,

  {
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
      "react-hooks": reactHooks,
      "react-compiler": reactCompiler,
      sonarjs,
      "jsx-a11y": jsxA11y,
      "react-refresh": reactRefresh,
      "import-x": importX,
      "local-rules": localRules,
    },

    rules: {
      ...reactHooks.configs.recommended.rules,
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

      "max-lines": ["warn", { max: 300, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["warn", { max: 80, skipBlankLines: true, skipComments: true }],
      "max-depth": ["warn", { max: 4 }],
      "max-params": ["warn", { max: 4 }],

      "local-rules/no-restricted-disable": "error",
      "no-restricted-syntax": ["error",
        { message: "Avoid useImperativeHandle. Use props + callbacks instead.", selector: "CallExpression[callee.name='useImperativeHandle']" },
      ],

      "local-rules/no-derived-state-in-effect": "error",
      "local-rules/no-invisible-state": "error",
      "local-rules/no-redundant-usecallback-native": "error",
      "local-rules/no-phosphor-without-icon-suffix": "error",

      "sonarjs/no-useless-catch": "error",

      "@typescript-eslint/consistent-type-imports": ["error", {
        prefer: "type-imports",
        fixStyle: "inline-type-imports",
      }],
    },
  },

  {
    files: ["**/*.test.{ts,tsx}", "**/__tests__/**"],
    rules: {
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "sonarjs/no-duplicate-string": "off",
      "max-lines": "off",
      "max-lines-per-function": "off",
      "max-params": "off",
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
    files: ["app/lib/stratum-engine.ts", "app/lib/stratum-globals.ts", "app/lib/stratum-engine-wrapper.ts", "app/lib/stratum-engine-adapter.ts", "app/lib/legacy-search.ts", "app/hooks/use-stratum-viewer.ts", "app/hooks/viewer/engine/pdf-highlight.ts"],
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
)

config.push({
  files: ["**/*.js", "**/*.mjs", "**/*.cjs"],
  ...tseslint.configs.disableTypeChecked,
})

export default config
