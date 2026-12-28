---
title: Next.js App Router & TypeScript
description: Best practices for Next.js App Router, Server vs Client components, route handlers, and strict TypeScript.
tags:
  - nextjs
  - react
  - typescript
  - frontend
  - fullstack
appliesTo:
  - nextjs
  - react
  - typescript
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T10:30:00.000Z'
---
- Prefer **Server Components** by default; add `"use client"` only at the smallest leaf component that needs browser state or event handlers.
- Validate all Route Handler (`app/api/**/route.ts`) request bodies and query params with `zod` before processing.
- Never import server-only modules (`node:fs`, secrets, DB clients) into Client Components.
- Handle loading (`loading.tsx`), error (`error.tsx`), and empty states explicitly for every data-driven view.
- Keep shared types in `src/lib/types.ts` and business logic in `src/lib/` so both UI and API routes reuse the same code.
