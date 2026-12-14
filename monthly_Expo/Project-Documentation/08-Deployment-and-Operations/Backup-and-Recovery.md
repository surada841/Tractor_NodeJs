# Backup and Recovery

## Backup Policy
- **Automated Daily Snapshots:** Managed PostgreSQL daily automated snapshots retained for **30 days** (`prod`) and **7 days** (`preprod`).
- **Point-in-Time Recovery (PITR):** WAL archiving enabled in `prod` allowing restore to any timestamp within the retention window.
- **Logical Export (`pg_dump`):** Pre-migration logical backup taken prior to every `prod` Flyway migration:
  ```bash
  pg_dump --format=custom --no-owner --dbname="$DATABASE_URL" --file="tractor_prod_$(date +%F_%H%M).dump"
  ```

## Restore Verification
- Monthly restore drill into an isolated staging database (`tractor_restore_test`), verifying row counts across `businesses`, `bookings`, `payments`, and `bulk_payments` and running `./mvnw test` / smoke queries.
