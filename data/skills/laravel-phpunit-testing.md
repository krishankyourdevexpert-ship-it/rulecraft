---
title: Laravel PHPUnit Feature & Unit Testing
description: PHPUnit 11 Feature and Unit testing standards for Laravel using isolated test DBs, fakes, and 1-route-per-file coverage.
tags:
  - laravel
  - php
  - phpunit
  - unit-tests
  - feature-tests
  - testing
appliesTo:
  - laravel
  - php
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:48:00.000Z'
---
- **Framework Discipline**: Follow the project's existing PHPUnit 11 setup (`phpunit.xml`); do not switch test frameworks or overwrite existing tests.
- **Isolated Test Database**: Run tests against `.env.testing` using `RefreshDatabase` or `DatabaseTransactions`—never touch dev or production databases.
- **Fake External Side Effects**: Always fake outbound calls and queues (`Http::fake()`, `Storage::fake()`, `Mail::fake()`, `Event::fake()`, `Bus::fake()`).
- **1-Route-Per-File Feature Tests**: Mirror the app's domain/module structure (`tests/Feature/` or `tests/Domains/<Domain>/Feature/`) and test:
  - Happy path (`200`/`201`, `assertJsonStructure`, `assertDatabaseHas`)
  - Validation errors (`422` with `assertJsonValidationErrors`)
  - Unauthenticated (`401`) and unauthorized/cross-tenant IDOR (`403`)
  - Boundary values, double-submit, and missing resource (`404`)
