---
title: Laravel 13 Debugging, Performance & Diagnostics
description: Root-cause debugging workflow for Laravel 13 covering Context structured logging, N+1 detection, bootstrap/app.php exception handling, queue triage, Artisan diagnostics, and zero leftover debug code.
tags:
  - laravel
  - laravel-13
  - php
  - debugging
  - diagnostics
  - logging
  - performance
  - n-plus-1
appliesTo:
  - laravel
  - laravel-13
  - php
priority: high
enabled: true
alwaysOn: false
version: 1.0.0
updatedAt: '2026-12-30T11:30:00.000Z'
---
- **Root-Cause Protocol**: Reproduce the exact request/command failure → inspect logs and stack trace → state the root cause in one sentence → write a failing regression test → apply the minimal fix → re-run tests. Never silence bugs with empty `try/catch` blocks.
- **Structured Logging & Context**:
  - Attach request/job correlation metadata (`user_id`, `tenant_id`, `request_id`) using Laravel's `Context` facade (`Context::add(...)`) so logs remain traceable across HTTP requests and queued jobs.
  - Never log passwords, bearer tokens, cookies, credit cards, or full sensitive request payloads.
- **Query & N+1 Diagnostics**:
  - Enable `Model::preventLazyLoading(!app()->isProduction())` in `AppServiceProvider::boot()` to catch N+1 queries early.
  - Enable `Model::shouldBeStrict(!app()->isProduction())` to surface silently discarded fillable attributes and missing attributes during development.
  - Use temporary `DB::listen()` or `->explain()` to diagnose slow queries; fix with eager loading (`with()`), `select()` column limits, indexes, or `chunkById()`.
- **Centralized Exception Handling**: Configure exception rendering and reporting in `bootstrap/app.php` via `withExceptions(function (Exceptions $exceptions) { ... })`. Return consistent, structured JSON error responses (`401`, `403`, `404`, `422`, `500`) without exposing internal paths or traces in production.
- **Artisan Diagnostic Checklist**:
  - `php artisan about` — verify PHP/Laravel versions, environment, cache state, and drivers.
  - `php artisan route:list --path=<prefix>` — inspect exact routes, HTTP methods, names, and middleware stack.
  - `php artisan queue:failed` / `php artisan queue:retry <id>` — inspect and replay failed jobs safely after fixing the root cause.
  - `php artisan optimize:clear` — clear stale config, route, event, and view caches when behavior diverges from code.
  - `php artisan pail` (if installed) or Pulse/Telescope — inspect real-time logs, slow requests, and exceptions.
- **Read-Only Inspection First**: When using `php artisan tinker`, perform read-only queries first; never mutate production data to "test" a fix.
- **Zero Leftover Debug Code**: Before completing any task, remove all temporary `dd()`, `dump()`, `var_dump()`, `ray()`, `Log::debug()`, and `DB::enableQueryLog()` statements.
