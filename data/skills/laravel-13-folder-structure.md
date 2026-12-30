---
title: Laravel 13 Folder Structure & Modular Architecture
description: Standard slim Laravel 13 directory layout and modular organization for Actions, Services, DTOs, FormRequests, API Resources, Policies, Jobs, AI agents, and mirrored tests.
tags:
  - laravel
  - laravel-13
  - php
  - folder-structure
  - architecture
  - clean-code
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
- **Slim Laravel 13 Core Layout**: Keep the framework's streamlined directory layout intact—do not reintroduce removed legacy kernels (`app/Http/Kernel.php`, `app/Console/Kernel.php`, `app/Exceptions/Handler.php`). Configure middleware, routing, and exceptions in `bootstrap/app.php`.
- **Standard Top-Level Structure**:
  - `app/` — Application code grouped by responsibility or domain
  - `bootstrap/` — Application bootstrapping (`app.php`, `providers.php`)
  - `config/` — Typed configuration arrays reading environment variables
  - `database/` — Migrations, factories, and deterministic seeders
  - `routes/` — `web.php`, `api.php`, `console.php`, `channels.php`
  - `storage/` & `public/` — Writable runtime storage and public entry point
- **Recommended Modular `app/` Layers** (reuse existing project convention before introducing new folders):
  - `app/Http/Controllers/` — Thin HTTP coordinators (validate → authorize → delegate → return resource)
  - `app/Http/Requests/` — Dedicated `FormRequest` validation & authorization
  - `app/Http/Resources/` — `JsonResource` / JSON:API response transformers
  - `app/Actions/` — Single-purpose, reusable business operations (e.g., `CreateOrderAction`)
  - `app/Services/` — Multi-step orchestration or external provider adapters
  - `app/DTOs/` — Immutable readonly data transfer objects crossing layer boundaries
  - `app/Models/` — Eloquent models using PHP attributes (`#[Table]`, `#[Fillable]`), relationships, and scopes
  - `app/Policies/` — Resource authorization rules (`view`, `create`, `update`, `delete`)
  - `app/Jobs/`, `app/Events/`, `app/Listeners/`, `app/Notifications/` — Async and event-driven flows
  - `app/AI/` — First-party Laravel AI SDK agents, tools, prompts, and structured output schemas
- **Domain-Driven Alternative (Large Apps)**: When the repository already groups by domain (`app/Domains/<Domain>/...`), follow that exact layout and mirror it in `tests/Domains/<Domain>/`.
- **Test Folder Parity**: Mirror application paths under `tests/Feature/` (HTTP/API/jobs/commands) and `tests/Unit/` (Actions, Services, DTOs, pure helpers) so every module has discoverable coverage.
