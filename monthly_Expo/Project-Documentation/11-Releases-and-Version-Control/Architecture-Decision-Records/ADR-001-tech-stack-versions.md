# ADR-001: Java 25 LTS + Spring Boot 4.1.x + PostgreSQL 17 Stack

- **Status:** Accepted (2026-12-10)
- **Context:** Workstation runs Eclipse Temurin Java `25.0.2+10-LTS`. Backend requires compatible LTS/active-support Spring Boot and PostgreSQL versions across `dev`, `test`, `preprod`, and `prod`.
- **Decision:** Standardize on **Java 25 LTS**, **Spring Boot `4.1.3`** (or `4.2.0`), **PostgreSQL `17.x`**, and **Flyway** (`spring-boot-starter-flyway` + `flyway-database-postgresql`). Avoid Spring Boot `4.0.x` (OSS EOL Dec 31, 2026) and avoid PostgreSQL 18 early Flyway metadata friction.
- **Consequences:** Native Java 25 support, active OSS maintenance beyond 2026, and identical Testcontainers PG 17 parity in CI.
