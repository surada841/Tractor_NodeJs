# ADR-002: Flyway Owns DDL; Hibernate Runs `ddl-auto: validate`

- **Status:** Accepted (2026-12-10)
- **Context:** Schema drift between dev and production causes runtime failures.
- **Decision:** Flyway applies all versioned SQL migrations; Hibernate runs `spring.jpa.hibernate.ddl-auto=validate` in all 4 environments (`dev`, `test`, `preprod`, `prod`), with `flyway.clean-disabled=true` in `preprod` and `prod`.
- **Consequences:** Any mismatch between Java JPA entities and PostgreSQL tables fails immediately on startup in `dev`/`test`.
