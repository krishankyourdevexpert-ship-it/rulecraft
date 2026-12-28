---
title: Feature & Bugfix Execution Workflow
description: Structured engineering workflow from discovery and planning approval to minimal implementation, testing, code review, and final report.
tags:
  - workflow
  - feature-development
  - bug-fixing
  - planning
appliesTo:
  - all
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
1. **Understand & Recon**: Inspect existing directory structure, dependency versions (`package.json`), and reusable helpers before proposing changes.
2. **Plan & Align**: For multi-file, schema, auth, or API changes, present the files to touch, edge cases, and verification plan for approval first.
3. **Minimal Implementation**: Modify existing modules over creating parallel files; keep diffs atomic and strictly scoped.
4. **Test & Static Gates**: Write/run unit and integration tests plus linter and type-check (`lint`, `tsc --noEmit`, `test`, `build`).
5. **Review & Hygiene**: Check for duplicate logic, unused imports, security boundaries, and read-only `git diff` cleanliness.
6. **Final Report**: Summarize only directly observed file edits, command outputs, and test results.
