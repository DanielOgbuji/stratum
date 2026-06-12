---
trigger: model_decision
description: Feature initialization, bug fixes, and maintenance. Pull Request creation and peer review for quality integration. Automated validation and stable branch management. Production tagging and environment configuration.
---

### Git Operations & Branching Strategy

Git operations are managed continuously by agents throughout the development cycle. Every logical block of work must be snapshotted with a commit. Commits should use [Conventional Commits](https://www.conventionalcommits.org/) format (e.g., `feat:`, `fix:`, `refactor:`).

#### 1. Branching Strategy
We use an isolated feature branching strategy:
- **Never commit directly to `main`**. The `main` branch is protected and represents the stable source of truth.
- **Do not push local development branches to GitHub** unless explicitly requested by the user.
- **Never push `main` to remote without explicit user approval.** Always ask first.
- **Always branch out**: For any new task, create a descriptive branch from the latest `main`. Use standard prefixes:
  - `feature/<name>` for new capabilities
  - `bugfix/<name>` for bug resolutions
  - `refactor/<name>` for structural improvements
  - `experiment/<name>` for throwaway R&D or prototypes

#### 2. Workflow Execution
- Agents must commit frequently (`git add -A; git commit -m "..."`) at every stable milestone or logical unit completion.
- When pulling remote updates, prefer `git pull --rebase` to maintain a linear, clean history.
- Ensure all code runs successfully (`vitest`, `tsc`, `lint`) before committing.

#### 3. Branch Lifecycle & Cleanup (What happens to previous branches)
Previous feature branches must not be left to rot locally, as it causes branch pollution and confusing context windows.
1. **Completion**: Once a feature is done and validated, a Pull Request is raised against `main`.
2. **Merge**: The PR is integrated using **Squash and Merge**. This condenses the agent's incremental micro-commits into a single, clean semantic commit on `main`.
3. **Cleanup**: After the remote branch is merged and deleted, agents or developers must clean up their local environment:
   - Switch back to main: `git checkout main`
   - Sync: `git pull`
   - Delete the stale local branch: `git branch -d feature/<name>` (or `-D` if forced).