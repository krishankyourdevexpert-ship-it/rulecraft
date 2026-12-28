---
title: Repository Recon & Global Code Search
description: Search existing functions, components, services, and dependency versions before planning or authoring any new code.
tags:
  - recon
  - search
  - architecture
  - reuse
appliesTo:
  - all
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
- **Dependency Check**: Read `package.json`, `composer.json`, or `pyproject.toml` first to verify exact framework and library versions; never guess APIs.
- **Global Code Search**: Search for existing utilities, hooks, validation schemas, API routes, and UI primitives before creating new files.
- **Economical Reading**: Locate exact symbols first, then read only the relevant line ranges rather than whole large files.
- **Reuse First**: Extend existing abstractions cleanly instead of introducing parallel implementations.
