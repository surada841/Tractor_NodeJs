# 06 — Non-Functional, Compatible Stack & Operations Spec

This specification guarantees **environment parity** across **Development (`dev`)**, **Testing (`test`)**, **Pre-Production (`preprod`)**, and **Production (`prod`)**.

---

## 1. Compatible Version Baseline

| Component | Pinned Version | Notes |
| :--- | :--- | :--- |
| **Java JDK** | **Eclipse Temurin 25 LTS** (`25.0.2+10-LTS`) | Verified installed on developer workstation (`java -version`). |
| **Spring Boot** | **`4.1.3`** (or **`4.2.0`**) | Spring Framework 7 / Jakarta EE 11 / Hibernate `7.4.x` / Jackson 3; native Java 25 support. |
| **PostgreSQL** | **`17.x`** (`postgres:17-alpine`) | Active support until Nov 2029; clean Flyway compatibility. |
| **Flyway** | **`spring-boot-starter-flyway`** + `flyway-database-postgresql` (`12.x`) | Both starter and PG module are mandatory in Spring Boot 4. |
| **Auth / JWT** | Spring Security + `spring-boot-starter-oauth2-resource-server` | Uses Nimbus JOSE+JWT (avoids Jackson 2/3 conflict in Boot 4). |
| **Frontend** | Node **`22.12+` LTS** (local `v24.19.0`), Vite `8.1.7`, React `19.2.0`, TypeScript `5.8.3`, TanStack Start `1.168.61` | Vite 8 requires Node `22.12+` (`20.19+`); runs on `:8080` locally, backend on `:8081`. |

---

## 2. Profile Matrix (`SPRING_PROFILES_ACTIVE`)

| Setting | `dev` | `test` | `preprod` | `prod` |
| :--- | :--- | :--- | :--- | :--- |
| **Database** | Docker PG 17 (`localhost:5432`) | Testcontainers PG 17 | Managed PG 17 | Managed PG 17 (TLS `require`) |
| **Hibernate `ddl-auto`** | `validate` | `validate` | `validate` | `validate` |
| **Flyway `clean-disabled`** | `false` | `false` | **`true`** | **`true`** |
| **SQL Debug Logging** | `true` | On failure | `false` (slow > 500ms) | `false` (slow > 500ms) |
| **Stacktraces in API** | `on_param` | `always` | **`never`** | **`never`** |
| **Swagger UI** | Enabled | Enabled | VPN/Admin gated | **Disabled** |
| **JDWP Port `5005`** | Optional localhost | Disabled | **Disabled** | **Disabled** |
| **OTP Delivery** | Dev log / deterministic stub (`VAARTIX_API_KEY` optional) | Deterministic stub (`VAARTIX_API_KEY` mock) | Vaartix Email OTP API (`VAARTIX_API_KEY`, sandbox/test recipients) | Vaartix Free Plan Email OTP API (`VAARTIX_API_KEY`, live TLS) |

Full deployment, Docker, CI/CD, monitoring, backup, and DR runbooks live in [`08-Deployment-and-Operations/`](../08-Deployment-and-Operations/Deployment-Guide.md).
