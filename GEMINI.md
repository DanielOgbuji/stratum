## Agent skills

### Issue tracker

Issues and PRDs live on GitHub Issues. See `docs/agents/issue-tracker.md`.

### Triage labels

Using default canonical labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout at repo root. See `docs/agents/domain.md`.

## Core Execution Rules

### 1. Mandatory Branching
- Always create a new branch (`feature/<name>` or `experiment/<name>`) for any new features, refactoring, or experimentation.
- Never commit directly to the `main` branch.
- Never push local development branches to GitHub unless explicitly requested by the user. Only push the `main` branch.

### 2. Step-by-Step Implementation with User Review
- Do not implement large blocks of changes all at once.
- Break down the implementation into single, logical steps (e.g., configuring one package, writing one helper function, creating one file).
- For each step: write the code, add clarifying comments where and when necessary, explaining the logic, present it to the user, explain what they should expect from the changes (visual, functional, or internal), and wait for explicit approval before proceeding to the next step.

### 3. PowerShell Compatibility
- Do not use `&&` as a command separator in terminal commands (it fails in Windows PowerShell).
- Use `;` to chain commands, or run them as separate command executions.

### 4. Style Restrictions (Shadcn Color & Typography System Only)
- Never use custom or arbitrary colors (e.g. hex values like `#0a0a0a` or Tailwind colors like `bg-zinc-950`).
- Always use the semantic CSS variables defined by Shadcn UI (`bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`, etc.).
- Do not introduce new typography or font families; use the pre-configured font stack only.
- Do not use arbitrary value classes (e.g., `min-h-[500px]` or `w-[320px]`) when canonical Tailwind scale classes exist (e.g., `min-h-125` or `w-80`).
- Ensure "no roundness in the UI" rule is respected: use only `rounded-none` or respect Shadcn UI configured radius tokens/variables. Never use custom roundness classes like `rounded-xl` or `rounded-full` for custom elements.
- Respect configured Shadcn UI shadows and borders.
- Only use CSS variables from Shadcn UI if creating custom styles or elements. Prefer using the default Shadcn UI components.
- **Preserve User UI Designs**: Never overwrite, replace, or revert custom card layouts, borders, colors, padding, margins, or styling adjustments made by the user (such as those in the AI Info or settings screens) without explicit confirmation.

### 5. Dev Server Ports
- Never open another dev server port if one is already running. If a port (e.g. 5173) is in use, find and kill the previous process rather than letting the server bind to an alternate port (e.g. 5174).

## 6. Token Optimization Rules
- **Short Tool Parameters**: Set `toolSummary` and `toolAction` fields to <= 4 words (e.g., "Edit file", "Check git status"). No full sentences.
- **Compressed Code Diffs**: Never output full file contents. Use unified git diff format with max 3 lines of context.
- **Log Filtering**: When running commands, filter logs using pipeline filters (e.g., `head`, `tail`, `Select-Object`, `Select-String`) to avoid dumping/showing log outputs. Don't output/show logs at all if not necessary.

