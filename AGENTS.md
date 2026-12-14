---
description: Strict Spec-Gate rule preventing vibe-coding drift by requiring Project-Documentation/ verification, user confirmation, and doc updates before coding undocumented features
---

# Documentation-First Spec Gate (`monthly_Expo/Project-Documentation/`)

`monthly_Expo/Project-Documentation/` is the **single source of truth** for scope, business rules, PostgreSQL 17 schema, security/RBAC, API contracts, and tech stack versions.

**Anti-Drift Rule:** Never silently add, remove, or alter documented functionality to satisfy an ad-hoc prompt.

## Mandatory Gate for Every Code, Config, or Schema Request

1. **Check `Project-Documentation/` BEFORE editing code:**
   Inspect the relevant specs (`02-Engineering-Specification-Pack/`, `04-Database-Documentation/`, `05-API-Documentation/`, `06-Security-Documentation/`, `03-System-Design/Technology-Stack.md`) whenever a prompt asks to add or change:
   - Any UI feature, screen, route, modal, filter, button, or export format
   - Any API endpoint, HTTP method, query param, request/response field, or error code
   - Any DB table, column, constraint, enum value, index, or Flyway migration
   - Any business formula, status transition, validation rule, or role/tenant permission
   - Any framework, runtime, or dependency version

2. **STOP and Ask if Undocumented or Contradictory:**
   If the requested functionality is **not** in `Project-Documentation/` (or conflicts with existing documented rules):
   - Do **not** edit application code, frontend components, backend classes, or SQL migrations yet.
   - Ask the user explicitly using this exact prompt:
     > *"This functionality (`<brief description>`) is not documented in `Project-Documentation/` (checked `<relevant doc file>`). Do you want me to proceed and update the documentation for it?"*

3. **Update Documentation FIRST When Approved:**
   Only after the user confirms to proceed:
   - Update **every affected specification file** (`02-Engineering-Specification-Pack/*`, `04-Database-Documentation/*` if schema changes, `05-API-Documentation/API-Documentation.md` + `OpenAPI-Specification.yaml` if API changes, `06-Security-Documentation/*` if auth/RBAC changes) **and** record the change in `11-Releases-and-Version-Control/CHANGELOG.md` (+ a new ADR in `Architecture-Decision-Records/` if architectural).
   - Only **then** implement the code/migration to match the updated docs.

4. **Exceptions (No Gate Required):**
   Pure bugfixes, CSS/layout tweaks, test additions, or refactors that strictly preserve already-documented behavior and contracts.
