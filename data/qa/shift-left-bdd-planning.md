---
title: Shift-Left BDD Test Planning
description: Convert requirements into atomic Given-When-Then acceptance criteria and risk-based test strategies before coding begins.
tags:
  - qa
  - bdd
  - shift-left
  - planning
  - acceptance-criteria
appliesTo:
  - all
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
- **Given-When-Then Criteria**: Translate every user story or bug fix into explicit, testable `Given <precondition>, When <action>, Then <observable outcome>` scenarios before writing code.
- **Risk-Based Prioritization**: Focus deepest test coverage on auth/permissions, data mutations, external boundaries, and state transitions.
- **Automation vs Exploratory**: Automate deterministic unit/API/integration checks; reserve exploratory testing for complex UI flows, visual layout, and concurrency edge cases.
