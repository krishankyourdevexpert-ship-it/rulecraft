---
title: shadcn/ui & Tailwind CSS v4 Component Patterns
description: Open-source component architecture using Tailwind CSS v4 @theme tokens, CVA variants, and Radix/headless primitives.
tags:
  - design
  - shadcn
  - tailwind
  - radix
  - components
appliesTo:
  - nextjs
  - react
  - web
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:53:00.000Z'
---
- **CSS-First `@theme` Tokens**: Define brand colors, spacing, and radii inside `@theme` in `globals.css` (`@import "tailwindcss";`) rather than legacy JS config overrides.
- **Variant Discipline (`cva` + `tailwind-merge`)**: Use `class-variance-authority` and `twMerge` for reusable component variants (`Button`, `Badge`, `Card`) to avoid long inline conditional class strings.
- **Headless Accessibility Primitives**: Use Radix UI / Base UI / React Aria for dialogs, popovers, dropdowns, and selects instead of custom `div` overlays.
- **Copy-Own-Extend**: Keep UI primitives local and composable (`children` slots) so teams can customize behavior without fighting opaque wrapper abstractions.
