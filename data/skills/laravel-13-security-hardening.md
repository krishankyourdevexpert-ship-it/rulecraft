---
title: Laravel 13 Security Hardening & OWASP Alignment
description: Security playbook for Laravel 13 covering PreventRequestForgery, Sanctum/Passport auth, Policy/Gate tenant isolation, mass assignment, SQLi/XSS prevention, rate limiting, and secure uploads.
tags:
  - laravel
  - laravel-13
  - php
  - security
  - owasp
  - auth
  - csrf
  - rbac
appliesTo:
  - laravel
  - laravel-13
  - php
priority: critical
enabled: true
alwaysOn: false
version: 1.0.0
updatedAt: '2026-12-30T11:30:00.000Z'
---
- **Modern Request-Forgery Protection**: Use Laravel 13's `PreventRequestForgery` middleware (replacing the deprecated `VerifyCsrfToken` alias) with strict `Sec-Fetch-Site` origin verification enabled. Never disable forgery protection globally; exempt only cryptographically signed webhooks with explicit HMAC verification.
- **Authentication & Session Hygiene**:
  - Protect non-public routes with `auth:sanctum`, `auth:api`, or `auth` middleware.
  - Regenerate session IDs on login (`$request->session()->regenerate()`) and invalidate on logout.
  - Scope personal access tokens with explicit abilities (`tokenCan(...)`) and set reasonable expiration times.
  - Enforce `HttpOnly`, `Secure`, and `SameSite=Lax` (or `Strict`) session cookies in production.
- **Authorization & Tenant Isolation (No IDOR)**:
  - Enforce `Policy` or `Gate` checks (`$this->authorize(...)` / `can:` middleware / `FormRequest::authorize()`) on every read, create, update, and delete endpoint.
  - Always scope queries to the authenticated user or active tenant/workspace; never trust client-supplied `user_id`, `tenant_id`, or `role` fields.
- **Mass Assignment & Input Validation**:
  - Explicitly define `#[Fillable([...])]` or `$fillable` on every Eloquent model—never use unguarded `$guarded = []` with raw `$request->all()`.
  - Validate all inputs in `FormRequest` classes and pass only `$request->validated()` into Actions/Models.
- **Injection & XSS Prevention**:
  - Never concatenate untrusted input into `DB::raw()`, `whereRaw()`, `orderByRaw()`, or shell commands (`Process::run()`). Always use bound parameters or strict allowlists.
  - Escape output with Blade `{{ ... }}`; avoid `{!! ... !!}` unless content is sanitized with a vetted HTML sanitizer.
- **Rate Limiting & Abuse Controls**: Apply `RateLimiter::for(...)` and `throttle:` middleware on login, registration, password reset, OTP, webhook, AI, and expensive search endpoints.
- **File Uploads, Signed URLs & Secrets**:
  - Validate MIME types, extensions, and max file sizes server-side; store private uploads outside `public/` and serve via signed temporary URLs (`Storage::temporaryUrl()`).
  - Never commit secrets or API keys, never log credentials/tokens, and keep `APP_DEBUG=false` in production so stack traces never leak to clients.
- **AI Endpoint Safety**: Validate and bound prompt sizes, enforce user auth + rate limits on Laravel AI SDK endpoints, and never execute raw LLM output as SQL, PHP, or shell commands.
