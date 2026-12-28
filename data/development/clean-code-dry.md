---
title: Clean Code, DRY & Modularity
description: Zero duplicate logic, small single-purpose functions, shallow nesting, and strict type safety.
tags:
  - development
  - clean-code
  - dry
  - refactoring
  - typescript
appliesTo:
  - all
priority: critical
enabled: true
alwaysOn: true
updatedAt: '2026-12-16T10:30:00.000Z'
---
- **Reuse Before Create**: Search for existing utilities, services, and components before authoring new ones.
- **No Duplicate Logic**: Extract shared helpers or parameterize differences instead of copy-pasting blocks.
- **Small Functions**: Keep functions single-purpose with shallow nesting and early returns.
- **Strict Types**: Avoid `any`; validate external boundaries (API, files, env) with schemas (`zod`).
