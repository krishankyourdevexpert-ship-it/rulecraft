---
title: Senior Code Review Checklist
description: Review diffs for minimum-change compliance, DRY reuse, dead code elimination, security boundaries, edge cases, and test coverage.
tags:
  - code-review
  - quality
  - dry
  - security
  - maintainability
appliesTo:
  - all
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
- **Scope & Minimal Diff**: Confirm every changed line is strictly scoped to the task; reject drive-by formatting or unrelated edits.
- **DRY & Architecture**: Check for duplicated business logic, parallel helpers, or bypassed project conventions.
- **Dead Code**: Verify zero leftover `console.log`/`dd()`/`print()`, unused imports, unused variables, or commented-out blocks.
- **Security & Edge Cases**: Confirm input validation, null/empty/boundary handling, and error status codes.
- **Verification**: Ensure tests, lint, and type-checks pass after the final edit.
