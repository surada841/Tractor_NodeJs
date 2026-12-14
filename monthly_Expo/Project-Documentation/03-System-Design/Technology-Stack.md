# Technology Stack (Compatible Versions)

All versions below are verified compatible across **Development (`dev`)**, **Testing (`test`)**, **Pre-Production (`preprod`)**, and **Production (`prod`)**.

| Layer | Technology | Version | Rationale |
| :--- | :--- | :--- | :--- |
| **JDK** | Eclipse Temurin OpenJDK | **25 LTS (`25.0.2+10`)** | Installed locally; latest LTS with Virtual Threads & performance improvements. |
| **Backend** | Spring Boot | **`4.1.3`** (or **`4.2.0`**) | Spring Framework 7 / Jakarta EE 11; native Java 25 support and active OSS lifecycle past Dec 2026. |
| **Persistence** | Spring Data JPA / Hibernate ORM | **Hibernate `7.4.x`** (Spring Boot 4.1 managed) | `ddl-auto: validate` everywhere; zero runtime schema drift. |
| **Database** | PostgreSQL | **`17.x`** (`postgres:17-alpine`) | 5-year active support until Nov 2029; rock-solid Flyway support. |
| **Migrations** | Flyway (`spring-boot-starter-flyway` + `flyway-database-postgresql`) | **Flyway `12.x`** (Spring Boot 4.1 managed) | Spring Boot 4 requires `spring-boot-starter-flyway` for auto-configuration + `flyway-database-postgresql` for PG. |
| **Connection Pool** | HikariCP | Spring Boot 4.1 managed | Default high-throughput JDBC pool. |
| **Security / JWT** | Spring Security + **`spring-boot-starter-oauth2-resource-server`** (Nimbus JWT) | Spring Boot 4.1 managed | Avoids Jackson 2 vs. Spring Boot 4 Jackson 3 clashes (`jjwt-jackson` caution); stateless JWT + BCrypt. |
| **API Docs** | `springdoc-openapi-starter-webmvc-ui` | Spring Boot 4 compatible | OpenAPI 3.1 + Swagger UI (disabled in `prod`). |
| **Email / OTP** | **Vaartix Transactional Email API (Free Plan)** | `5,000` emails/mo free | Sends email OTPs for self-registration, forgot password, and owner change-password (`VAARTIX_API_KEY`). |
| **Payments** | **Razorpay Checkout + Java SDK** | Official Razorpay API | Collects `1M` / `3M` / `6M` / `1Y` SaaS subscription fees directly into Super Admin's Razorpay merchant account. |
| **Mobile APK** | **Capacitor (`@capacitor/core` + `@capacitor/android`)** | v7 / v8 compatible with Vite 8 | Wraps the Vite SPA bundle into an Android `.apk` (`monthly_Expo/capacitor.config.ts`). |
| **Testing (BE)** | JUnit 5, Mockito, Testcontainers PostgreSQL 17 | Spring Boot 4.1 managed | Real PostgreSQL 17 integration testing. |
| **Node.js & Frontend** | Node **`22.12+` LTS** (local `v24.19.0`), React `19.2.0`, TanStack Start `1.168.61`, Vite `8.1.7`, TypeScript `5.8.3` | Already in `monthly_Expo/package.json` | Vite 8 requires Node `20.19+` or `22.12+` LTS (`require(esm)` support). |
