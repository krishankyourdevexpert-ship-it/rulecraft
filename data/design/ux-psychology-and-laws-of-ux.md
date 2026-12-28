---
title: UX Psychology (Laws of UX) & Inclusive Components
description: UI/UX heuristics from Laws of UX and Inclusive Components for target sizing, cognitive load, and accessible interactive patterns.
tags:
  - design
  - ux
  - laws-of-ux
  - inclusive-components
  - accessibility
appliesTo:
  - nextjs
  - react
  - web
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:53:00.000Z'
---
- **Fitts's Law**: Size primary interactive targets generously (`>= 44x44px` on touch) and place them close to the user's current focus area.
- **Hick's & Miller's Laws**: Reduce decision fatigue with progressive disclosure and chunk navigation, menus, and forms into 4–7 logical items.
- **Jakob's Law**: Use familiar layout conventions, form controls, and keyboard shortcuts instead of inventing non-standard interactions.
- **Inclusive Component Patterns (`inclusive-components.design`)**:
  - Build tabs with `role="tablist"`, `role="tab"`, `role="tabpanel"`, and arrow-key navigation.
  - Trap focus inside open modals/dialogs and restore focus to the trigger on `Escape` or close.
  - Pair sortable table headers with `aria-sort` and clear visual indicators.
