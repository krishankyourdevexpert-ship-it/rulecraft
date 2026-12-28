---
title: AGENTS.md & Open-Source Agent Skills Standard
description: Portable repository-level agent instructions and modular skill authoring conventions from agents.md and open-source skill repos.
tags:
  - industry-standards
  - agents-md
  - skills
  - documentation
  - open-source
appliesTo:
  - all
priority: normal
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:53:00.000Z'
---
- **Root `AGENTS.md` Standard (`agents.md`)**: Keep a concise root `AGENTS.md` listing exact build, lint, type-check, and test commands, key directory boundaries, and repo-specific gotchas.
- **Focused, Modular Skills**: Author each skill around a single responsibility with clear applicability tags, concrete constraints, and verifiable exit criteria.
- **Tool-Agnostic Portability**: Write rules in clean Markdown with YAML frontmatter so standards work across any AI coding assistant or local dashboard without vendor lock-in.
- **Keep Rules Actionable**: Prefer verifiable checklists and exact command names over vague prose.
