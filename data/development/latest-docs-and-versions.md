---
title: Latest Documentation & Version Verification
description: Always verify exact installed package versions from project manifests and follow matching official documentation before writing code.
tags:
  - docs
  - documentation
  - latest-standards
  - versions
  - dependencies
  - compatibility
appliesTo:
  - all
priority: critical
enabled: true
alwaysOn: true
updatedAt: '2026-12-28T10:45:00.000Z'
---
- **Check Installed Versions First**: Read the active project's manifest (`package.json`, `composer.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`) and lockfile before choosing any framework API.
- **Read Current Local & Official Docs**: Prefer root `AGENTS.md`, `CLAUDE.md`, bundled framework docs (e.g., `node_modules/next/dist/docs/`), and current official documentation over stale training-data patterns.
- **Heed Breaking Changes & Deprecations**: Match the installed major version (e.g., Next.js 16, React 19, Tailwind v4, Zod v4, Laravel 11/12) and never introduce deprecated APIs.
- **No Unapproved Dependencies**: Reuse already-installed packages before proposing or installing new libraries.
