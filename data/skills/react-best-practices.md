---
title: React & Next.js Best Practices
description: Performance and composition guidelines covering Server/Client boundaries, async waterfalls, bundle hygiene, and scalable component APIs.
tags:
  - react
  - nextjs
  - performance
  - composition
  - frontend
appliesTo:
  - nextjs
  - react
  - typescript
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
- **Server-First Boundaries**: Keep components as Server Components by default; add `"use client"` only to interactive leaf components.
- **Eliminate Waterfalls**: Start independent async fetches in parallel (`Promise.all`) instead of awaiting sequentially.
- **Composition Over Boolean Props**: Prefer compound components or explicit slot props over proliferating boolean flags (`isCompact`, `withHeader`, `noBorder`).
- **Bundle & State Hygiene**: Avoid importing heavy server/node modules in client components; derive computed state during render instead of redundant `useEffect` syncs.
