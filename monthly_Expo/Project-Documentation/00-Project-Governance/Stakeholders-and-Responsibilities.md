# Stakeholders and Responsibilities

| Role / Stakeholder | Organization / Persona | Primary Responsibilities |
| :--- | :--- | :--- |
| **Product Owner / Project Sponsor** | Suradas Software Solutions | Approves scope, resolves open business decisions (ADRs), approves Spec-Gate change requests, signs off UAT & production releases. |
| **Platform Super Admin** | Operations Team (`Surada Ganesh` — `suradaganesh841@gmail.com`) | Onboards/monitors registered tractor businesses, activates/deactivates accounts, resets owner passwords, configures platform settings and role-wide owner module access. |
| **Business Owner (Tenant Admin)** | Tractor Haulage Businesses (e.g., `Surya Rao`, `Kiran Naidu`, `Anitha Sharma`) | Daily booking entry, delivery completion, payment collection, bulk settlement, expense logging, monthly P&L review. |
| **Frontend Engineering** | Web Team (`monthly_Expo/`) | Maintains TanStack Start/React UI, Zod validation, `src/lib/api/` client integration, and Vitest suite. |
| **Backend & Database Engineering** | Java/Spring Boot Team | Owns Spring Boot `4.1.x` APIs, Spring Security JWT/RBAC, Flyway PostgreSQL 17 migrations, and Testcontainers integration tests. |
| **QA & DevOps** | Release Team | Executes functional/API/security/performance test suites, manages `dev`/`test`/`preprod`/`prod` profiles, CI/CD, backups, and monitoring. |
