---
title: OWASP Web Top 10 (2025) & API Security Top 10
description: Comprehensive web and API security checklist covering access control, SSRF, crypto, injection, auth/sessions, BOLA, and rate limiting.
tags:
  - industry-standards
  - security
  - owasp
  - api
  - auth
  - ssrf
appliesTo:
  - all
priority: critical
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:45:00.000Z'
---
### Web Application Top 10 Controls
- **A01 Broken Access Control & SSRF**: Enforce authorization server-side on every request; validate object ownership (prevent IDOR); validate/allow-list outbound URLs to block SSRF.
- **A02 Security Misconfiguration**: Disable debug endpoints/stack traces in production; configure `Content-Security-Policy`, `X-Frame-Options`, `Strict-Transport-Security`, and tight CORS policies.
- **A03 Supply Chain Failures**: Commit lockfiles (`package-lock.json`); audit third-party dependencies for known CVEs.
- **A04 Cryptographic Failures**: Enforce TLS 1.2+, hash passwords with Argon2/bcrypt, and keep API keys/secrets in environment vaults—never in source control.
- **A05 Injection**: Use parameterized queries/ORMs, allow-list schema validation (`zod`), and context-aware output encoding to prevent SQLi, command injection, and XSS.
- **A07 Authentication & Sessions**: Invalidate sessions on logout, enforce short token lifetimes, and set `HttpOnly`, `Secure`, and `SameSite` flags on auth cookies.
- **A09/A10 Logging & Fail-Safe Defaults**: Log auth/access failures without PII or secrets; fail closed on unexpected exceptions.

### API Security Top 10 Controls
- **BOLA & Function-Level Auth**: Verify resource ownership and role permissions on every `/api/` endpoint.
- **Mass Assignment**: Explicitly pick/validate writable fields with schemas—never bind raw request JSON directly to DB models.
- **Resource Consumption**: Apply rate limiting, pagination bounds, and payload size limits on public and authenticated endpoints.
