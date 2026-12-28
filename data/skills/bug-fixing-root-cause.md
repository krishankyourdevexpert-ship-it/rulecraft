---
title: Root-Cause Debugging & Minimal Bug Fixing
description: Diagnose root causes instead of patching symptoms, write a failing regression test first, apply the smallest fix, and verify end-to-end.
tags:
  - debugging
  - bug-fixing
  - regression-test
  - root-cause
appliesTo:
  - all
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
1. **Reproduce**: Confirm the exact failure mode, inputs, and error output before editing code.
2. **Identify Root Cause**: State the underlying cause in one clear sentence—never mask symptoms with silent `try/catch` fallbacks.
3. **Regression Test First**: Write a failing deterministic test that reproduces the bug.
4. **Minimal Fix**: Apply the smallest possible diff without unrelated refactors or side effects.
5. **Verify**: Run the regression test, full test suite, linter, and type-checker after the final edit.
