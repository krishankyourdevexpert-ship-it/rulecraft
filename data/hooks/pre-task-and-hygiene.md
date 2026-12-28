---
title: Pre-Task Recon & Post-Edit Hygiene Hooks
description: Mandatory lifecycle checks before starting a task and before declaring any task complete.
tags:
  - hooks
  - hygiene
  - git-safety
  - lint
appliesTo:
  - all
priority: critical
enabled: true
alwaysOn: true
updatedAt: '2026-12-16T10:30:00.000Z'
---
### Pre-Task Hook
1. Call `resolve_task_context` with the task description and stack to load active Rulecraft standards.
2. Search the repository for existing helpers, components, and patterns before writing new code.

### Post-Edit Hygiene Hook
1. Remove all temporary debug statements (`console.log`, `dd()`, `print()`), unused imports, and dead code.
2. Run static checks (`npm run lint`, `npx tsc --noEmit`) and unit/integration tests.
3. Run read-only `git status` and `git diff` to verify only intentional, task-scoped changes exist. Never auto-push or reset git history.
