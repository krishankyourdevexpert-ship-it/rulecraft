---
title: Laravel 13 Testing & QA Standards (PHPUnit & Pest)
description: Comprehensive Laravel 13 testing playbook covering PHPUnit 11/12 and Pest parity, isolated test databases, fakes, 1-route-per-file API tests, JSON:API contracts, and negative/auth/edge-case coverage.
tags:
  - laravel
  - laravel-13
  - php
  - testing
  - phpunit
  - pest
  - qa
  - api-testing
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
- **Framework Discipline**: Match the repository's installed test runner (`phpunit/phpunit` 11/12 or `pestphp/pest`) from `composer.json` and `phpunit.xml`. Never switch test frameworks or overwrite existing tests.
- **Isolated Test Database**: Run all tests strictly with `APP_ENV=testing` against a dedicated test database (`RefreshDatabase` or `DatabaseTransactions`). Never execute tests against development or production data.
- **Deterministic Fixtures & Factories**: Build test state with Eloquent Model Factories (`User::factory()->create()`) and explicit overrides. Avoid relying on shared global seeders or wall-clock drift (`$this->travelTo()` / `Carbon::setTestNow()`).
- **Mandatory External Fakes**: Never hit real third-party networks, object storage, mailers, or queues in automated tests:
  - `Http::fake()` (verify outbound calls with `Http::assertSent()` / `Http::preventStrayRequests()`)
  - `Storage::fake()`, `Mail::fake()`, `Notification::fake()`, `Event::fake()`, `Bus::fake()`, `Queue::fake()`
  - Fake first-party Laravel AI SDK responses so LLM tests stay fast, offline, and deterministic.
- **1-Route-Per-File Feature Coverage**: For APIs and critical web routes, cover all 7 QA dimensions:
  1. **Happy Path**: `200`/`201`/`204`, `assertJsonStructure` / JSON:API contract keys, `assertDatabaseHas`.
  2. **Validation Errors**: `422` with `assertJsonValidationErrors` for missing, wrong-type, and oversized fields.
  3. **Authentication**: `401` when unauthenticated or token is revoked/expired.
  4. **Authorization / IDOR**: `403` when accessing another user's or tenant's resource (cross-tenant isolation).
  5. **Not Found & Invalid State**: `404` for missing IDs; `409`/`422` for disallowed state transitions.
  6. **Rate Limits & Double-Submit**: `429` throttling check and idempotency verification for duplicate POST/PATCH requests.
  7. **Side Effects & Boundaries**: Empty lists, pagination edges, Unicode/special chars, soft-deleted records, and asserted dispatched jobs/events.
- **Unit & Regression Tests**: Test Actions, Services, DTOs, Policies, and pure helpers directly under `tests/Unit/`. Every bug fix must include a failing regression test before applying the minimal fix.
- **Evidence-First Execution**: Run targeted tests (`php artisan test --filter=...`) during iteration and the full affected suite before claiming `PASS`.
