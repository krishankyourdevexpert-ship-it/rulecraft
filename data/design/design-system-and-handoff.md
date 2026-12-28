---
title: Design System & Token Handoff
description: Tiered design tokens (primitive -> semantic -> component), primitive reuse, and minimum visual diff discipline.
tags:
  - design
  - design-system
  - tokens
  - ui
  - handoff
appliesTo:
  - nextjs
  - react
  - web
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
- **Tiered Tokens**: Map raw palette values to semantic tokens (surface, foreground, border, accent) and component tokens rather than hardcoding hex values in components.
- **Reuse Primitives**: Use existing UI components, modals, buttons, and layout containers before creating new variants.
- **Responsive & State Parity**: Design desktop and mobile viewports together; explicitly style loading skeletons, empty states, inline errors, and disabled states.
- **Minimum Visual Diff**: Do not alter global CSS variables or unrelated screens when building a scoped feature.
