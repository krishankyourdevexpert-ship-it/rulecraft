---
title: UI Critique, Polish & Design Steering
description: Actionable design-review vocabulary (audit, critique, polish, bolder/quieter, distill, clarify, harden) inspired by impeccable and taste-skill on GitHub agent-skills.
tags:
  - design
  - ui
  - ux
  - critique
  - polish
  - audit
  - review
  - frontend
appliesTo:
  - nextjs
  - react
  - web
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-31T06:46:00.000Z'
sourceType: local
sourceUrl: https://github.com/pbakaus/impeccable
---
Adapted from top design agent-skills (`pbakaus/impeccable`, `Leonxlnx/taste-skill`).

Use these focused steering passes when reviewing or refining any interface before shipping:

- **`audit` (Technical Check)**: Inspect contrast (light & dark), spacing rhythm, responsive overflow, focus indicators, semantic HTML, and token compliance.
- **`critique` (UX Evaluation)**: Evaluate visual hierarchy, scannability, information density, primary CTA clarity, and whether the layout feels domain-native rather than templated.
- **`polish` (Final Precision)**: Tighten optical alignment, baseline spacing, border weights, icon sizing, hover/active feedback, and transition timing (150–250ms).
- **`distill` (Remove Noise)**: Strip redundant borders, extra wrapper cards, decorative pills/badges, and low-value helper text until only essential signal remains.
- **`bolder` / `quieter` (Dial Intensity)**: Deliberately raise contrast/scale on hero focal points (`bolder`) or soften competing chrome, shadows, and accent colors (`quieter`).
- **`clarify` (Tighten Copy)**: Rewrite vague labels, empty states, and error messages so the user immediately knows what happened and what to do next.
- **`harden` (Edge Cases)**: Test long names, empty collections, slow/failed network responses, narrow mobile screens (`375px`), and keyboard-only navigation.
