---
title: UI/UX & WCAG 2.1/2.2 Design Standards
description: Design token discipline, required interactive states, semantic HTML, and accessibility compliance.
tags:
  - design
  - ui
  - ux
  - wcag
  - accessibility
  - frontend
appliesTo:
  - nextjs
  - react
  - web
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T10:30:00.000Z'
---
- **Design Tokens**: Reuse existing surface/foreground tokens and spacing scale; avoid one-off hardcoded colors.
- **Required States**: Every data-driven or interactive view must handle **loading**, **error**, **empty**, and **disabled/submitting** states.
- **Accessibility (WCAG 2.1/2.2)**:
  - Use native `<button>`, `<a>`, `<input>`, `<label>` — never clickable `<div>`s.
  - Ensure keyboard navigation (`Tab`, `Enter`, `Escape`) and visible focus rings.
  - Maintain contrast >= 4.5:1 for normal text and >= 3:1 for large text/UI controls.
