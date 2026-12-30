---
title: Laravel 13 Features, PHP Attributes & Upgrade Standards
description: Modern Laravel 13 conventions covering PHP 8.3-8.5, PHP Attributes for models/jobs/commands, JSON:API Resources, first-party AI SDK, Cache::touch(), and L12-to-L13 upgrades.
tags:
  - laravel
  - laravel-13
  - php
  - php-8.3
  - attributes
  - json-api
  - ai-sdk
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
- **PHP Runtime Requirements**: Target **PHP 8.3 – 8.5** (PHP 8.2 is dropped in Laravel 13). Declare `"php": "^8.3"` in `composer.json`, use `declare(strict_types=1);` where project conventions permit, and leverage typed class constants and readonly properties/classes.
- **First-Class PHP Attributes**: Prefer native Laravel 13 PHP attributes over repetitive protected properties when creating or modernizing classes:
  - Eloquent models: `#[Table('users', key: 'id')]`, `#[Fillable(['name', 'email'])]`, `#[Hidden(['password', 'remember_token'])]`.
  - Queue jobs, commands, and middleware: apply attribute-based configuration instead of duplicating boilerplate properties.
- **JSON:API Resources**: Use Laravel 13's first-party JSON:API Resource support when building spec-compliant APIs (`data`, `type`, `id`, `attributes`, `relationships`, `included`). Preserve backward-compatible payloads on existing mobile/client endpoints.
- **First-Party Laravel AI SDK**: Use the production-stable, provider-agnostic Laravel AI SDK for LLM text generation, embeddings, tool calls, and semantic/vector search instead of ad-hoc raw HTTP calls to provider APIs. Keep prompts, tool schemas, and provider configs centralized.
- **Modern Cache Utilities**: Use `Cache::touch($key, $ttl)` to extend TTL without fetching or deserializing the cached payload.
- **Minimal-Risk Upgrade Path (L12 → L13)**: Verify `composer.json` constraints, replace deprecated CSRF aliases (`VerifyCsrfToken` → `PreventRequestForgery`) intentionally, run the full test suite, and audit any overridden framework methods before shipping.
