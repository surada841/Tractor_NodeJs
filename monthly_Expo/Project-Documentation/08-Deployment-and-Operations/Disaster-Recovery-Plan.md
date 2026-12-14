# Disaster Recovery Plan (DRP)

## Recovery Objectives
- **RPO (Recovery Point Objective):** <= 5 minutes (via PostgreSQL WAL PITR)
- **RTO (Recovery Time Objective):** <= 60 minutes

## Incident Recovery Runbook
1. **Assess & Isolate:** Identify failure scope (application container crash, bad migration, or PostgreSQL primary outage) and place maintenance banner if DB restore is needed.
2. **Application Rollback:** Re-deploy previous known-good container tag via CI/CD.
3. **Database Recovery:**
   - Provision new PostgreSQL 17 instance from latest PITR timestamp or `pg_dump` artifact.
   - Verify Flyway `flyway_schema_history` matches deployed application version.
4. **Smoke Verification:** Test Super Admin login, Business Owner dashboard load, and `/actuator/health` before restoring public traffic.
5. **Post-Incident Review:** Document root cause and preventive actions in `11-Releases-and-Version-Control/`.
