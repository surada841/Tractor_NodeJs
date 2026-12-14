# Initial Bootstrap, Seeding & `.env.example` Specification

## 1. Platform Defaults (`V2__seed_platform_defaults.sql` — All Environments)
Flyway `V2__seed_platform_defaults.sql` safely seeds singleton `platform_settings`, default `subscription_plans` (`1M`, `3M`, `6M`, `1Y`), global baseline `master_load_types`, and global `master_expense_categories` idempotently:
```sql
INSERT INTO platform_settings (id, platform_name, support_email, support_phone, allow_self_registration, default_currency)
VALUES (1, 'Tractor Expo', 'support@tractorsaas.in', '9000000001', TRUE, 'INR')
ON CONFLICT (id) DO NOTHING;
```

## 2. Secure `SUPER_ADMIN` Bootstrap (`ApplicationRunner`)
Never hardcode a production `SUPER_ADMIN` password inside a Flyway SQL file. Instead, run a Spring Boot `ApplicationRunner` on startup:
1. Check `users` for any account with `role = 'SUPER_ADMIN'`.
2. If none exists:
   - Read `APP_BOOTSTRAP_ADMIN_EMAIL` (default `suradaganesh841@gmail.com` in `dev`), `APP_BOOTSTRAP_ADMIN_NAME` (`Surada Ganesh`), `APP_BOOTSTRAP_ADMIN_MOBILE`, and `APP_BOOTSTRAP_ADMIN_PASSWORD` from environment variables (in `dev`, fallback to `9000000001` / `admin1234` only when profile is `dev`; in `preprod`/`prod`, fail startup if unset).
   - Hash with `BCryptPasswordEncoder` and insert the `SUPER_ADMIN` user (`status = 'ACTIVE'`).
3. Once created, subsequent restarts skip bootstrap cleanly.

## 3. Demo Seed Separation (`dev` Profile Only)
- Demo businesses (`biz-1`..`biz-4`) mirroring `monthly_Expo/src/lib/tractor/demo-data.ts` live in `classpath:db/seed-dev/` and are **only** included when `spring.flyway.locations` adds `classpath:db/seed-dev` in `application-dev.yml`.

## 4. `.env.example` Templates

### Frontend (`monthly_Expo/.env.example`)
```dotenv
VITE_DATA_MODE=api
VITE_API_BASE_URL=http://localhost:8081/api
```

### Backend (`backend/.env.example`)
```dotenv
SPRING_PROFILES_ACTIVE=dev
SERVER_PORT=8081
SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/tractor_dev
SPRING_DATASOURCE_USERNAME=tractor_app
SPRING_DATASOURCE_PASSWORD=dev_only_password
APP_JWT_SECRET=replace-with-at-least-32-character-random-secret
APP_CORS_ALLOWED_ORIGINS=http://localhost:8080
APP_BOOTSTRAP_ADMIN_EMAIL=suradaganesh841@gmail.com
APP_BOOTSTRAP_ADMIN_NAME=Surada Ganesh
APP_BOOTSTRAP_ADMIN_MOBILE=9000000001
APP_BOOTSTRAP_ADMIN_PASSWORD=change-me-in-staging-and-prod
```
