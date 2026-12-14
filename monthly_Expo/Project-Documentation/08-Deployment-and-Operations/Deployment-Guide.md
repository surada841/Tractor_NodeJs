# Deployment Guide

## 1. Prerequisites
- **Java:** Eclipse Temurin OpenJDK **25 LTS** (`25.0.2+10`)
- **Database:** PostgreSQL **17.x** (`postgres:17-alpine`)
- **Frontend:** Node.js `22.12+` LTS (compatible with Vite `8.1.7`) + `npm` / `bun`

## 2. Local Development Run (`dev`)
1. Start PostgreSQL 17 via Docker Compose (`localhost:5432`, DB `tractor_dev`).
2. Start Backend on `:8081`:
   ```bash
   ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
   ```
   Optional remote JDWP debug (`dev` only):
   ```bash
   ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev -Dspring-boot.run.jvmArguments="-agentlib:jdwp=transport=dt_socket,server=y,suspend=n,address=*:5005"
   ```
3. Start Frontend on `:8080`:
   ```bash
   cd monthly_Expo
   npm run dev
   ```

## 3. Pre-Production (`preprod`) & Production (`prod`) Deployment
1. Build frontend (`npm run build`) and backend executable JAR (`./mvnw clean package -DskipTests` after CI tests pass).
2. Set `SPRING_PROFILES_ACTIVE=prod` (or `preprod`) and inject `DB_URL`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `CORS_ALLOWED_ORIGINS`, `VAARTIX_API_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `RECEIPT_SIGNING_PRIVATE_KEY` via secret manager / environment variables.
3. On startup, Flyway applies pending `V*__*.sql` migrations (`clean-disabled=true`) and Hibernate runs `ddl-auto=validate`.
4. Verify `/actuator/health` returns `{"status":"UP"}` before shifting load-balancer traffic.
