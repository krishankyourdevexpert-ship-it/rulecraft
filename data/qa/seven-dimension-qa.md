---
title: 7-Dimension QA & Verification Checklist
description: Comprehensive QA verification covering happy path, negative/validation, auth, edge cases, UI states, and regression.
tags:
  - qa
  - testing
  - e2e
  - regression
appliesTo:
  - all
priority: high
enabled: true
alwaysOn: true
updatedAt: '2026-12-16T10:30:00.000Z'
---
Before signing off on any feature or bug fix, verify:
1. **Happy Path**: Primary user flow succeeds end-to-end.
2. **Negative & Validation**: Malformed/missing inputs return clear `400` errors without crashing.
3. **Security & Boundaries**: Path traversal, unauthorized access, and injection attempts are blocked.
4. **Edge Cases**: Empty lists, long strings, special characters, and duplicate submissions behave safely.
5. **State & Persistence**: Changes persist across page reloads and server restarts.
6. **Static & Automated Gates**: `lint`, `tsc --noEmit`, `build`, and unit tests all pass after the final edit.
7. **Browser & Console**: Zero uncaught console errors or failed network requests in the live UI.
