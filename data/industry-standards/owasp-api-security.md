---
title: OWASP Top 10 & API Contract Standards
description: Industry security hygiene covering input validation, path traversal, authz, secrets, and consistent API errors.
tags:
  - industry-standards
  - security
  - owasp
  - api
  - rest
appliesTo:
  - all
priority: critical
enabled: true
alwaysOn: true
updatedAt: '2026-12-16T10:30:00.000Z'
---
- **Input & Boundary Validation**: Validate all external inputs (body, query, path params) with strict schemas; reject unknown/malformed inputs with `400`.
- **Path & Injection Safety**: Normalize and verify file paths stay within the intended root directory; never interpolate user input into shell commands or SQL.
- **Auth & Least Privilege**: Authorize every non-public endpoint and scope queries to the active user/tenant.
- **Secrets**: Never commit or log API keys, tokens, or credentials.
- **Consistent API Responses**: Return structured JSON errors (`{ error: string }`) with accurate HTTP status codes (`400`, `401`, `403`, `404`, `500`).
