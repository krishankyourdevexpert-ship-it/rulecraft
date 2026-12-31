---
title: Minimal Change, YAGNI & Evidence-Backed Delivery
description: Anti-over-engineering discipline, YAGNI scoping, and evidence-carrying delivery inspired by top GitHub agent-skills (ponytail, gstack, addyosmani/agent-skills).
tags:
  - engineering
  - yagni
  - minimal-diff
  - planning
  - verification
  - architecture
appliesTo:
  - all
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-31T06:46:00.000Z'
sourceType: local
sourceUrl: https://github.com/addyosmani/agent-skills
---
Adapted from top engineering agent-skills (`DietrichGebert/ponytail`, `garrytan/gstack`, `addyosmani/agent-skills`).

- **Best Code Is Unwritten Code (YAGNI)**: Solve only the requested problem. Do not add speculative abstractions, unused config flags, wrapper layers, or "future-proofing" helpers with a single caller.
- **Smallest Correct Diff**: Edit existing modules in place before creating new files. Keep changes strictly scoped to the task without drive-by formatting or unrelated refactors.
- **Reuse & Standard Library First**: Prefer platform APIs, installed dependencies, and existing project helpers over inventing custom utilities or adding new packages.
- **Delete Complexity Safely**: Remove dead branches, redundant state, and obsolete comments introduced by your change.
- **Evidence-Carrying Completion**: Never report a task as "done" or "working" without attaching directly observed proof (test command output, build/type-check result, or live UI verification). Clearly label anything unverified.
