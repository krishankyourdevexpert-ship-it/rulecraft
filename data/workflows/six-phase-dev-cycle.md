---
title: 6-Phase Day-to-Day Dev Cycle
description: End-to-end engineering workflow from discovery and planning to implementation, static gates, QA, and delivery.
tags:
  - workflow
  - planning
  - dev-cycle
  - delivery
appliesTo:
  - all
priority: critical
enabled: true
alwaysOn: true
updatedAt: '2026-12-16T10:30:00.000Z'
---
1. **Understand & Plan**: Inspect codebase, identify files to touch, list edge cases, and align on plan for non-trivial changes.
2. **Design & Architecture**: Reuse existing design tokens/primitives, define loading/error/empty states, and plan modular single-responsibility code.
3. **Clean Implementation**: Write DRY, strictly typed code with minimal diffs.
4. **Static Quality Gate**: Run linter, type-checker, and formatter; resolve all errors/warnings.
5. **QA & Visual Verification**: Run unit/integration tests and verify live UI flows in a browser across desktop and mobile viewports.
6. **Delivery Summary**: Report only directly observed file changes, test outputs, and remaining manual steps.
