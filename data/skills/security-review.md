---
title: Security Review & Hardening
description: Audit code for authentication, authorization, input validation, injection, XSS, path traversal, secrets exposure, and unsafe defaults.
tags:
  - security
  - auth
  - validation
  - xss
  - injection
  - secrets
appliesTo:
  - all
priority: critical
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
- **Authentication & Authorization**: Verify every non-public route enforces authentication (`401`) and object/role authorization (`403`); scope queries to the active user/tenant.
- **Input & Boundary Validation**: Validate request bodies, query params, path params, and file paths with strict schemas (`zod`); reject invalid payloads with `400`.
- **Injection & Path Safety**: Never interpolate untrusted input into SQL, shell commands, `eval`, or `dangerouslySetInnerHTML`; resolve file paths and verify `resolved.startsWith(baseDir + path.sep)`.
- **Secrets & Error Hygiene**: Never hardcode or log API keys, tokens, or stack traces in client responses.
