---
title: DTCG Design Tokens & Browser Design QA Gates
description: W3C DTCG token structure and objective browser-measured enforcement gates for contrast, focus, target size, overflow, and light/dark parity.
tags:
  - design
  - dtcg
  - tokens
  - design-qa
  - wcag
  - a11y
  - verification
  - ui
appliesTo:
  - nextjs
  - react
  - web
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-31T06:45:00.000Z'
sourceType: local
sourceUrl: https://github.com/plugin87/ux-ui-agent-skills
---
Inspired by `plugin87/ux-ui-agent-skills` (XIAS) design-system enforcement doctrine.

- **W3C DTCG Token Format**:
  - Structure portable design tokens using `$value`, `$type`, and `$description` across three layers: **primitive** (raw scale) → **semantic** (intent/role aliases) → **component** (scoped overrides).
  - Keep CSS variables (`@theme` / `:root` / `.dark`) synced with semantic tokens so components never hardcode raw hex colors or magic pixel spacing.
- **Objective Enforcement Gates (Verify in a Real Browser)**:
  - **Token Compliance**: Zero hardcoded hex/rgb values or arbitrary spacing tokens bypassing the project's semantic scale.
  - **Contrast Parity (Light & Dark)**: Measured rendered contrast `>= 4.5:1` for normal text and `>= 3:1` for large text and interactive UI boundaries in **both** light and dark themes.
  - **Overflow & Responsive Gate**: Zero unintended horizontal overflow (`scrollWidth <= innerWidth`) across mobile (`375px`), tablet (`768px`), and desktop (`1280px+`) viewports.
  - **Focus & Keyboard Gate**: Every interactive control is `Tab`-reachable with a visible `focus-visible` indicator and no keyboard traps.
  - **Target Size Gate**: Touch/primary controls meet `>= 44×44px` on mobile (WCAG 2.2 AA floor `>= 24×24px` on dense desktop controls).
  - **State Completeness Gate**: Visually confirm **loading**, **error**, **empty**, and **disabled/submitting** states render cleanly with zero console or network errors.
- **No Unverified Sign-Off**: Report only checks backed by directly observed browser/test output; mark skipped checks as `Not Verified`.
