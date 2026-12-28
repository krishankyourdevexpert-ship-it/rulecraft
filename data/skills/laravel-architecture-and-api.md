---
title: Laravel Architecture, Eloquent & API Standards
description: Best practices for Laravel controllers, Form Requests, Actions/Services, Eloquent N+1 prevention, Policies, and API Resources.
tags:
  - laravel
  - php
  - backend
  - api
  - eloquent
appliesTo:
  - laravel
  - php
priority: high
enabled: true
alwaysOn: false
updatedAt: '2026-12-16T16:48:00.000Z'
---
- **Thin Controllers & Actions**: Keep controllers focused on HTTP handling; delegate business logic to reusable Domain Actions or Services.
- **Form Requests**: Validate and authorize all incoming request payloads in dedicated `FormRequest` classes (`rules()`, `authorize()`); never validate inline in large controllers.
- **Eloquent & Mass Assignment**: Always define explicit `$fillable` properties, use eager loading (`with()`) to prevent N+1 queries, and wrap multi-table writes in `DB::transaction()`.
- **Authorization**: Enforce `Policy` / `Gate` checks on every resource endpoint to prevent IDOR and cross-tenant data leaks.
- **API Contracts**: Transform responses with `JsonResource` classes and return consistent HTTP status codes (`200`, `201`, `400`/`422`, `401`, `403`, `404`).
