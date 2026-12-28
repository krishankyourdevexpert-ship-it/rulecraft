---
title: Safe Refactoring & Dead Code Elimination
description: Targeted refactoring without changing external behavior, plus mandatory dead code, unused import, and debug log cleanup.
tags:
  - development
  - refactoring
  - hygiene
  - clean-code
  - dry
appliesTo:
  - all
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
- **Behavior Preservation**: Refactor only targeted duplication or complexity; never alter external APIs, return shapes, or unrelated files.
- **Zero Duplicate Logic**: Extract shared helpers or parameterize differences instead of maintaining parallel copy-pasted blocks.
- **Dead Code & Debug Cleanup**:
  - Remove all temporary debug statements (`console.log`, `dd()`, `dump()`, `print()`, `var_dump()`).
  - Remove unused imports, unused local variables, orphaned helpers, and obsolete commented-out code.
- **Verify After Refactor**: Re-run linter, type-checker, and existing tests after every refactoring pass.
