---
title: Unit & Feature Testing Protocol
description: Write deterministic, isolated tests covering happy path, negative validation, auth boundaries, and edge cases.
tags:
  - testing
  - unit-tests
  - vitest
  - qa
appliesTo:
  - all
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
- **Mandatory Coverage**: Every new feature or bug fix must test:
  1. **Happy Path**: Expected success behavior and persisted state.
  2. **Negative & Validation**: Missing/malformed inputs return `400` or explicit errors.
  3. **Auth & Boundaries**: Unauthenticated (`401`), unauthorized (`403`), and path traversal/IDOR attempts fail safely.
  4. **Edge Cases**: Empty lists, boundary lengths, special characters, and duplicate submissions.
- **Isolation**: Use temporary directories (`os.tmpdir()`), transactions, or isolated test fixtures; never mutate real workspace data.
- **No Flaky Retries**: Fix shared state or timing issues instead of re-running tests until green.
