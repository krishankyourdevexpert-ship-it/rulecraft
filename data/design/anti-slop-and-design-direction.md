---
title: Anti-AI-Slop & Design Direction
description: Pre-code DESIGN.md visual direction, anti-slop guardrails, typography/color craft, micro-copy, and fluid motion inspired by SpaceDesign and open agent-skills.
tags:
  - design
  - anti-slop
  - design-md
  - typography
  - color
  - motion
  - ui
  - ux
  - frontend
appliesTo:
  - nextjs
  - react
  - web
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-31T06:45:00.000Z'
sourceType: local
sourceUrl: https://spacedesign.art/skill/
---
Adapted from community UI/UX agent-skills (`frontend-design`, `no-ai-design-slop`, `design-taste-frontend`, `better-typography`, `better-colors`, `better-motion`, `better-writing`).

- **Plan Visual Direction First (`DESIGN.md`)**: Before writing UI code, establish the product tone, layout grid, spacing rhythm, typography pairing (display + body + mono), and color roles (surface, foreground, border, muted, single primary accent, semantic status).
- **Anti-AI-Slop Guardrails**:
  - Avoid default purple/indigo gradients, neon glowing borders, glassmorphism everywhere, and decorative pill/badge clutter.
  - Break cookie-cutter "centered hero + 3 identical icon cards" layouts with intentional visual hierarchy, asymmetry, or domain-native structure.
  - Use realistic, concise UI copy — never filler prose or stacked marketing buzzwords.
- **Typography & Spacing Craft**:
  - Pair a clear typographic scale (`display`, `h1–h3`, `body`, `caption`, `mono`) with tight display tracking, comfortable body line-height (`1.5–1.65`), and readable measure (`<= 68ch`).
  - Maintain consistent spacing multiples (4px/8px grid) and align elements strictly to shared baselines.
- **Color Workflow**:
  - Prefer perceptual color scales (`OKLCH` or `HSL`) with paired light/dark surface tokens and verified WCAG contrast before shipping.
  - Reserve the primary accent color for key actions, active navigation, and high-value signals.
- **Fluid Motion & Micro-Interactions**:
  - Animate only GPU-composited properties (`transform`, `opacity`, `clip-path`) with crisp easing curves or subtle spring physics (150–300ms UI transitions).
  - Always respect `@media (prefers-reduced-motion: reduce)` by disabling or simplifying non-essential motion.
