---
title: QA Scenario & Regression Testing
description: Adversarial scenario testing covering 401/403/IDOR, double-submits, feature-flag toggles, defect logging, and evidence-backed sign-off.
tags:
  - qa
  - regression
  - exploratory
  - security-testing
  - sign-off
appliesTo:
  - all
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
- **Forbidden Paths First**: Verify unauthenticated (`401`), unauthorized (`403`), cross-tenant/IDOR, invalid state transitions, and malformed payload (`400`) paths.
- **Resilience & Concurrency**: Test rapid double-submits, empty/boundary inputs, network failures, and rollback/feature-flag off behavior.
- **Evidence-First Sign-Off**: Mark a scenario `PASS` only with directly observed command output, HTTP status/payload, or live UI verification. Log unverified items as `NOT VERIFIED`.
