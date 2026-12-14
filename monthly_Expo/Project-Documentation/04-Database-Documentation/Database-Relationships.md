# Database Relationships (`17` Tables + `1` Global Sequence)

| Parent Table | Child Table | Cardinality | Foreign Key | On Delete Policy | Rationale |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `businesses` | `master_load_types` | `0..1 : N` | `master_load_types.business_id` | `CASCADE` | `NULL` for Flyway-seeded default load types; set for owner custom load types managed in `/master-data`. |
| `businesses` | `master_expense_categories` | `0..1 : N` | `master_expense_categories.business_id` | `CASCADE` | `NULL` for Flyway-seeded default expense categories; set for owner custom expense categories managed in `/master-data`. |
| `businesses` | `master_villages` | `0..1 : N` | `master_villages.business_id` | `CASCADE` | Tenant-scoped villages managed in `/master-data` and reflected in the Customer `village` field (`V6__master_villages.sql`). |
| `businesses` | `business_subscriptions` | `1 : N` | `business_subscriptions.business_id` | `CASCADE` | Tracks `1M`/`3M`/`6M`/`1Y` free-trial and Razorpay subscription periods per tenant. |
| `subscription_plans` | `business_subscriptions` | `1 : N` | `business_subscriptions.plan_code` | `RESTRICT` | Links each tenant subscription to its plan tier (`1M`, `3M`, `6M`, `1Y`). |
| `users` | `businesses` | `1 : 0..1` | `businesses.owner_user_id` | `RESTRICT` | `SUPER_ADMIN` has no business; `BUSINESS_OWNER` owns 1 business in v1. |
| `businesses` | `business_settings` | `1 : 1` | `business_settings.business_id` | `CASCADE` | Settings live and die with the business record. |
| `businesses` | `customers` | `1 : N` | `customers.business_id` | `RESTRICT` | Tenant ownership key. |
| `businesses` | `bookings` | `1 : N` | `bookings.business_id` | `RESTRICT` | Enables fast tenant-scoped queries without joining through `customers`. |
| `customers` | `bookings` | `1 : N` | `bookings.customer_id` | `RESTRICT` | Matches `deleteCustomer` guard: cannot delete customer with bookings. |
| `customers` | `bulk_payments` | `1 : N` | `bulk_payments.customer_id` | `RESTRICT` | Preserves settlement audit history. |
| `bookings` | `payments` | `1 : N` | `payments.booking_id` | `RESTRICT` *(recommended per Open Decision #1; `CASCADE` in draft `V1`)* | Links every payment to its settled booking; `payments.business_id` is an intentional denormalization for direct cash-date reporting without joining `bookings`. |
| `bulk_payments` | `payments` | `0..1 : N` | `payments.bulk_payment_id` | `CASCADE` | Links generated bulk allocation rows back to parent bulk receipt (`BulkPayment.allocations` is projected directly from `payments`—no duplicate `payment_allocations` table). |
| `businesses` | `transaction_receipts` | `1 : N` | `transaction_receipts.business_id` | `RESTRICT` | Multi-tenant ownership & owner-scoped transaction receipt queries (`V3__secure_receipts.sql`). |
| `users` | `transaction_receipts` | `1 : N` | `transaction_receipts.owner_id` | `RESTRICT` | Ties issued receipt permanently to issuing Business Owner. |
| `bookings` | `transaction_receipts` | `1 : N` | `transaction_receipts.booking_id` | `RESTRICT` | Preserves immutable receipt integrity (even when cancelled). |
| `payments` | `transaction_receipts` | `0..1 : 1` | `transaction_receipts.payment_id` | `RESTRICT` | Links payment transaction to its unique receipt (`NULL` only for `UNPAID` load-only receipts). |
| `transaction_receipts` | `receipt_amendments` | `1 : N` | `receipt_amendments.receipt_id` | `RESTRICT` | Append-only amendment & cancellation notes preserving unaltered original receipts (`V3`). |
| `businesses` | `vehicle_expenses` | `1 : N` | `vehicle_expenses.business_id` | `RESTRICT` | Tenant-isolated expense log. |
| `users` | `audit_logs` | `0..1 : N` | `audit_logs.actor_user_id` | `SET NULL` | Tracks actor user without breaking logs on failed/anonymous login. |
| `businesses` | `audit_logs` | `0..1 : N` | `audit_logs.target_business_id` | `SET NULL` | Tracks which owner/business was logged into, viewed, or modified. |
