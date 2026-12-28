---
title: Feature & E2E Testing (Next.js, React & Laravel)
description: End-to-end feature testing standards covering full request-to-DB/UI flows, Playwright browser checks, and negative/auth scenarios.
tags:
  - feature-tests
  - e2e
  - playwright
  - nextjs
  - react
  - laravel
  - testing
appliesTo:
  - nextjs
  - react
  - laravel
  - typescript
  - php
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:48:00.000Z'
---
- **Full-Flow Verification**: Feature tests must exercise the real boundary—from HTTP route/handler or UI form through validation, auth, and persistence—rather than mocking the entire system under test.
- **Next.js / React UI E2E (Playwright)**:
  - Verify critical user journeys on both desktop and mobile viewports.
  - Assert zero uncaught console errors, zero failed (`>= 400`) network responses, and proper loading/empty/error states.
  - Verify changes persist across page reloads.
- **API & Laravel Feature Tests**:
  - Test every endpoint across positive, validation (`400`/`422`), unauthenticated (`401`), unauthorized/IDOR (`403`), not-found (`404`), and duplicate-submit paths.
- **Deterministic Fixtures**: Seed isolated test data per test/file and clean up automatically so tests never depend on execution order.
