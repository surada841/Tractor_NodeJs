# Environment Configuration (`dev` / `test` / `preprod` / `prod`)

## Spring Boot Profile Matrix

| Property | `dev` | `test` | `preprod` | `prod` |
| :--- | :--- | :--- | :--- | :--- |
| `server.port` | `8081` | Random (`0`) | `8081` | `8081` |
| `spring.datasource.url` | `jdbc:postgresql://localhost:5432/tractor_dev` | Testcontainers PG 17 | Managed PG 17 (`sslmode=require`) | Managed PG 17 (`sslmode=require`) |
| `spring.jpa.hibernate.ddl-auto` | `validate` | `validate` | `validate` | `validate` |
| `spring.jpa.open-in-view` | `false` | `false` | `false` | `false` |
| `spring.jpa.show-sql` | `true` | `false` | `false` | `false` |
| `spring.flyway.clean-disabled` | `false` | `false` | `true` | `true` |
| `spring.flyway.locations` | `classpath:db/migration,classpath:db/seed-dev` | `classpath:db/migration` | `classpath:db/migration` | `classpath:db/migration` |
| `server.error.include-stacktrace` | `on_param` | `always` | `never` | `never` |
| `springdoc.swagger-ui.enabled` | `true` | `true` | `true` (VPN gated) | `false` |
| `app.otp.dev-mode` | `true` | `true` | `false` | `false` |

## Required Environment Variables (`preprod` & `prod`)
- `SPRING_PROFILES_ACTIVE` (`preprod` or `prod`)
- `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`
- `APP_JWT_SECRET` (minimum 32-byte random key)
- `APP_CORS_ALLOWED_ORIGINS` (comma-separated exact origins)
- **`VAARTIX_API_KEY`** + **`VAARTIX_FROM_EMAIL`** (Vaartix Free Plan email OTP)
- **`RAZORPAY_KEY_ID`**, **`RAZORPAY_KEY_SECRET`**, **`RAZORPAY_WEBHOOK_SECRET`** (Super Admin Razorpay merchant credentials)
- **`RECEIPT_SIGNING_PRIVATE_KEY`** (External private key for PKCS#7/CMS PDF receipt signing; never committed in git or stored in PostgreSQL)
- `VITE_API_BASE_URL` (frontend build/runtime API URL)
- `VITE_RAZORPAY_KEY_ID` (public Razorpay Key ID for Checkout UI)
