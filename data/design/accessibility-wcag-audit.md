---
title: WCAG 2.1/2.2 Accessibility Audit
description: Accessibility checklist covering semantic HTML landmarks, keyboard navigation, focus indicators, touch targets, forms, and contrast.
tags:
  - design
  - accessibility
  - wcag
  - a11y
  - keyboard
appliesTo:
  - nextjs
  - react
  - web
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
- **Semantic Landmarks**: Use `<main>`, `<nav>`, `<aside>`, `<header>`, `<article>`, and logical heading order (`h1` -> `h2` -> `h3`).
- **Keyboard & Focus**: Every interactive control must be reachable via `Tab`, operable with `Enter`/`Space`/`Escape`, and show a clear `focus-visible` ring.
- **Labels & ARIA**: Associate every `<input>`/`<select>`/`<textarea>` with a `<label htmlFor>`, use `aria-label` on icon-only buttons, and `role="alert"` on error banners.
- **Contrast & Targets**: Maintain >= 4.5:1 contrast for normal text, >= 3:1 for large text/UI controls, and >= 44x44px touch targets on mobile.
