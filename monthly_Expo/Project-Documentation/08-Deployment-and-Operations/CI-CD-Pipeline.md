# CI/CD Pipeline

## Pipeline Stages
1. **Frontend Checks (`monthly_Expo/`):**
   - `npm ci` -> `npm run lint` -> `npx tsc --noEmit` -> `npm test` (`vitest run`) -> `npm run build`
2. **Backend Checks *(Target Phase 3 — once `backend/` is implemented from its 0-byte skeleton)*:**
   - `./mvnw verify` (runs unit tests + Testcontainers `postgres:17-alpine` integration tests + Flyway `V1`–`V3` migration validation)
3. **Container Build & Security Scan:**
   - Build Docker image, scan dependencies/OS packages, tag with Git SHA + SemVer.
4. **Promote to `preprod`:**
   - Deploy automatically on `main` merge -> run Flyway dry-run/migration -> execute smoke API checks -> QA sign-off.
5. **Promote to `prod`:**
   - Manual approval gate + pre-deploy PostgreSQL snapshot -> rolling deploy -> `/actuator/health` verification.
