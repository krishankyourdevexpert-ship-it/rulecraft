---
title: Core Web Vitals & Frontend Performance
description: Next.js and React performance checklist targeting LCP <= 2.5s, INP <= 200ms, and CLS <= 0.1.
tags:
  - performance
  - core-web-vitals
  - lcp
  - inp
  - cls
  - nextjs
  - react
appliesTo:
  - nextjs
  - react
  - typescript
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:53:00.000Z'
---
- **LCP (<= 2.5s)**:
  - Render initial data in React Server Components to minimize TTFB.
  - Use `next/image` with `priority` on above-the-fold hero images and self-host fonts via `next/font`.
- **INP (<= 200ms)**:
  - Keep `"use client"` on the smallest interactive leaf components.
  - Wrap non-urgent state updates in `React.startTransition` and defer third-party scripts with `next/script` (`strategy="lazyOnload"`).
- **CLS (<= 0.1)**:
  - Always set explicit `width`/`height` or `aspect-*` containers on media and embeds.
  - Match `<Suspense>` skeleton dimensions to the final loaded content and avoid unreserved top-viewport banners.
- **Verification**: Test under 4x CPU and Fast 3G throttling in DevTools, not only on fast local hardware.
