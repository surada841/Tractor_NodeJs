# Maintenance Guide

1. **Flyway Schema Changes:** Never alter `V*__*.sql` files already applied in `preprod`/`prod`. Add sequential `V{next}__description.sql` migrations and update [Database-Migration-History.md](../04-Database-Documentation/Database-Migration-History.md).
2. **Dependency & Security Patching:** Monthly review of Spring Boot 4.1.x/4.2.x patch releases, PostgreSQL minor updates, and `npm audit` in `monthly_Expo/`.
3. **Database Housekeeping:** Schedule periodic `VACUUM ANALYZE` checks and monitor index bloat on `bookings` and `payments`.
4. **Verification Table Cleanup:** Purge expired/unverified rows older than 30 days from `registration_verifications`.
5. **Automated Subscription Expiry Sweep (`@Scheduled`):** Run a scheduled Spring Boot job (`0 5 0 * * *` daily + startup check) that transitions any `business_subscriptions` row with `expires_at < CURRENT_DATE` and `status = 'ACTIVE'` to `'EXPIRED'` and automatically sets the matching `businesses.status` and `users.status` to `'INACTIVE'`.
