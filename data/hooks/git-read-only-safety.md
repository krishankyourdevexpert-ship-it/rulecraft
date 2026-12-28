---
title: Git Read-Only Safety Policy
description: Strict read-only git policy forbidding destructive or mutating git commands unless explicitly directed by the user.
tags:
  - git
  - git-safety
  - hooks
  - read-only
  - security
appliesTo:
  - all
priority: critical
enabled: true
alwaysOn: true
updatedAt: '2026-12-16T16:45:00.000Z'
---
Git operations across all workspaces must remain **strictly read-only** unless explicitly directed by the user:
- **FORBIDDEN (Never execute automatically)**:
  - `git push` (never push commits, tags, or branches to any remote).
  - `git rm`, `git reset`, `git clean`, `git rebase`, or destructive branch operations.
  - `git checkout -- <file>` or `git restore <file>` (do not discard uncommitted user changes).
  - Automatic `git add` or `git commit` unless explicitly commanded by the user.
- **ALLOWED (Read-Only Inspection Only)**:
  - `git status`, `git diff`, `git log`, `git show`, `git branch` (listing only).
