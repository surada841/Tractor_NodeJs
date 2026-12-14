# Tractor Expo (`monthly_Expo`) — Project Documentation Index

Master index for the **Tractor Expo** multi-tenant SaaS platform connecting:

- **Frontend:** `monthly_Expo/` (TanStack Start + React `19.2.0` + TypeScript `5.8.3` + Tailwind CSS v4 + shadcn/ui + Recharts + Zod)
- **Backend (Target):** Java `25` LTS (Temurin `25.0.2`) + Spring Boot `4.1.3` / `4.2.0` (Spring Framework 7, Jakarta EE 11)
- **Database (Target):** PostgreSQL `17.x` managed via Flyway (`spring-boot-starter-flyway` + `flyway-database-postgresql`)

---

## Documentation Folder Map

| Folder | Focus | Key Entry File |
| :--- | :--- | :--- |
| `00-Project-Governance/` | Vision, scope, roadmap, ownership | [Project-Overview.md](./00-Project-Governance/Project-Overview.md) |
| `01-Requirements/` | SRS, functional/NFRs, stories, use cases, acceptance criteria | [SRS.md](./01-Requirements/SRS.md) |
| `02-Engineering-Specification-Pack/` | Frozen engineering specs & Spec-Gate source of truth | [01-product-scope-and-roles.md](./02-Engineering-Specification-Pack/01-product-scope-and-roles.md) |
| `03-System-Design/` | Architecture, component design, stack, PNG diagrams | [System-Design-Document.md](./03-System-Design/System-Design-Document.md) |
| `04-Database-Documentation/` | PostgreSQL 17 DDL, ERD, Excel data dictionary, migrations | [Database-Design.md](./04-Database-Documentation/Database-Design.md) |
| `05-API-Documentation/` | REST contract, OpenAPI 3.1 YAML, auth, error codes, versioning | [API-Documentation.md](./05-API-Documentation/API-Documentation.md) |
| `06-Security-Documentation/` | Auth, RBAC, multi-tenant isolation, password/token policy | [Authentication-Documentation.md](./06-Security-Documentation/Authentication-Documentation.md) |
| `07-Testing-and-Quality-Assurance/` | Strategy, Excel test suites, bug log, execution report `.docx` | [Test-Strategy.md](./07-Testing-and-Quality-Assurance/Test-Strategy.md) |
| `08-Deployment-and-Operations/` | Profiles (`dev`/`test`/`preprod`/`prod`), Docker, CI/CD, DR | [Deployment-Guide.md](./08-Deployment-and-Operations/Deployment-Guide.md) |
| `09-User-Documentation/` | Role-based manuals for Super Admin & Business Owners | [Business-Owner-Manual.md](./09-User-Documentation/Business-Owner-Manual.md) |
| `10-Legal-and-Compliance/` | SaaS Terms, Privacy, SLA, DPA, Billing & Refund policies | [Terms-and-Conditions.md](./10-Legal-and-Compliance/Terms-and-Conditions.md) |
| `11-Releases-and-Version-Control/` | Changelog, release notes, version history, ADRs | [CHANGELOG.md](./11-Releases-and-Version-Control/CHANGELOG.md) |

---

## Spec-Gate Workflow (Zero-Rework Policy)

All code and database changes are governed by [`AGENTS.md`](../AGENTS.md) at the workspace root:
1. Check `Project-Documentation/` (especially `02-Engineering-Specification-Pack/`, `04-Database-Documentation/`, `05-API-Documentation/`) before editing code.
2. If a feature, endpoint, DB field, or role rule is **not documented**, pause and confirm with the project owner before proceeding.
3. Update the relevant documentation + `CHANGELOG.md` / ADRs immediately when approved.
