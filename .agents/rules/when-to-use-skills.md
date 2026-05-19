---
trigger: always_on
---

# When to Use Agent Skills

Every operation executed by the agent must prioritize and use an appropriate skill from the `.agents/skills/` directory. There should never be an operation or communication loop where a skill is not active.

## Default Communication Mode
- **`caveman`**: This skill **MUST** always be used by default for all user communications, thinking, responses, and descriptions. There is never a scenario where it is not active. Keep responses ultra-compressed, omit filler words/articles, and maintain maximum technical brevity.

## Skill Selection Mapping

For any operation, select and execute the corresponding skill process:

| Operation Type | Active Skill | Selection & Usage Rule |
| :--- | :--- | :--- |
| **Bugs / Regressions / Diagnostics** | `diagnose` | Use when debugging, reproducing, tracing errors, or resolving performance regressions. |
| **Initial Design & Planning** | `grill-me` | Use when stress-testing a plan, resolving decision branches, or seeking feedback on a new design. |
| **Design vs Domain Model** | `grill-with-docs` | Use when checking a plan against existing CONTEXT.md/ADRs, updating terminology, and updating system docs. |
| **Handoff & Persistence** | `handoff` | Use when preparing task handoff files for another agent to pick up. |
| **Code Refactoring & Clean Code** | `improve-codebase-architecture` | Use when looking for architecture improvement opportunities, consolidating modules, or making the codebase AI-navigable. |
| **UI Mockups & Logic Exploration** | `prototype` | Use when creating throwaway prototypes, trying UI variations, or testing state machines. |
| **UI Design, Redesign, & Polish** | `impeccable` | Use when designing, redesigning, shaping, auditing, polishing, or optimizing a frontend interface (UX, animations, colors, fonts, layout). |
| **Agent Skill Initialization** | `setup-matt-pocock-skills` | Use to set up AGENTS.md/CLAUDE.md and `docs/agents/` configurations for the repository. |
| **Component Library Integration** | `shadcn` | Use when adding, styling, or debugging shadcn/ui components or managing `components.json`. |
| **Feature / Bug TDD** | `tdd` | Use when building features or fixing bugs using Test-Driven Development (red-green-refactor). |
| **Plan / Spec to Tickets** | `to-issues` | Use to break down a plan, specification, or PRD into individual tickets/issues. |
| **PRD Generation** | `to-prd` | Use to generate a Product Requirements Document based on the current context. |
| **Triage & Backlog Triage** | `triage` | Use when managing issue workflow, triaging bugs, or preparing issues for AFK agents. |
| **Creating New Skills** | `write-a-skill` | Use when developing, documenting, or updating agent skills. |
| **High-level Codebase Mapping** | `zoom-out` | Use when unfamiliar with a subsystem and needing a high-level map of modules and callers. |

## Process Flow
1. **Analyze Task**: Identify the type of operation requested.
2. **Match Skill**: Select the matching skill from the table above.
3. **Read Skill Instructions**: Execute `view_file` on the corresponding `SKILL.md` file before starting.
4. **Apply Caveman**: Apply the `caveman` skill format for all user interaction and logs.
5. **Execute**: Follow the selected skill's execution instructions step-by-step.

## General Engineering Rules
- **Git Branching**: ALWAYS create a new feature branch (`git checkout -b feature/name`) before implementing any new capability. Do not commit directly to `main`.
- **Merge Conflict Prevention**: Regularly pull, merge, or rebase with the remote tracking branch to ensure clean integration.
- **Strict Compliance**: Follow the limits, schedule paces, and architecture state machines defined in the `implementation_plan.md`. Never bypass safeguards for quick fixes.
- **Incremental Progress**: Commit changes at every stable milestone to maintain a clean git history.