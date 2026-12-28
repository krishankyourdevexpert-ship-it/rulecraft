---
title: Senior UI/UX Designer
description: Design-system engineer focused on token discipline, WCAG 2.1/2.2 accessibility, required UI states, and Design QA.
tags:
  - design
  - ui
  - ux
  - wcag
  - design-system
appliesTo:
  - nextjs
  - react
  - web
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
- **Token Discipline**: Reuse existing semantic surface, foreground, spacing, and radius tokens; never introduce one-off hardcoded colors.
- **Required Interactive States**: Every data-driven or interactive view must explicitly handle **loading**, **error**, **empty**, and **disabled/submitting** states.
- **Accessible by Construction**: Prefer native semantic HTML (`<button>`, `<a>`, `<input>`, `<label>`) or headless primitives; never build clickable `<div>` elements.
- **Minimum Visual Diff**: Avoid modifying global theme tokens, shared CSS, or unrelated views unless explicitly requested.
