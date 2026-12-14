# Multi-Tenant Data Isolation

Tractor Expo uses **shared-schema multi-tenancy** partitioned by `business_id UUID NOT NULL`.

## Mandatory Isolation Controls
1. **Trusted Tenant Source:** `businessId` is read **exclusively** from the verified JWT claim inside `JwtAuthFilter` -> `TenantContext`. Request query parameters or JSON body fields named `businessId` on Business Owner endpoints are ignored or rejected.
2. **Repository Query Enforcement:** Every Spring Data JPA repository method for tenant entities (`CustomerRepository`, `BookingRepository`, `PaymentRepository`, `BulkPaymentRepository`, `TransactionReceiptRepository`, `VehicleExpenseRepository`) **must** include `businessId` in its `WHERE` clause (e.g., `findByTransactionIdAndBusinessId(String transactionId, UUID businessId)`).
3. **PostgreSQL Row-Level Security (Target Defense-in-Depth — Open Decision #6):**
   ```sql
   -- Applied to tenant tables in preprod/prod when Open Decision #6 is confirmed:
   ALTER TABLE transaction_receipts ENABLE ROW LEVEL SECURITY;
   ALTER TABLE transaction_receipts FORCE ROW LEVEL SECURITY;
   CREATE POLICY tenant_isolation_receipts ON transaction_receipts
       USING (current_setting('app.bypass_rls', true) = 'true'
              OR business_id = NULLIF(current_setting('app.current_business_id', true), '')::UUID);
   ```
   Spring AOP sets `SET LOCAL app.current_business_id = ?` inside `@Transactional` business calls and `app.bypass_rls = 'true'` exclusively for `SUPER_ADMIN` / public QR token lookups.
4. **Opaque Cross-Tenant Failures:** Accessing another tenant's UUID or `Transaction ID` via `/api/receipts/**` or `/api/bookings/**` returns `404 Not Found` (preventing cross-tenant ID enumeration).
5. **Super Admin Read-Only Boundary:** Super Admin drilldown (`/super-admin/businesses/{id}`) is strictly read-only on tenant ledger data.
