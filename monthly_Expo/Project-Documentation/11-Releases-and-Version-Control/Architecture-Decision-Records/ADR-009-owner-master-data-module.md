# ADR-009: Dedicated Tractor Owner Master Data Module & Super Admin Cleanup

- **Status:** Approved (2026-12-12)
- **Decision:**
  1. Extract **Load Types Master Data** out of Tractor Owner `/settings` into a dedicated Tractor Owner module and sidebar item at `/master-data`.
  2. Ensure every custom load type added in `/master-data` is immediately reflected in `activeLoadTypeNames` and displayed prominently in the **New Load Booking** `Material` dropdown (`BookingFormDialog`) and `/bookings` Material filter.
  3. Remove the `/super-admin/master-data` route, Super Admin sidebar entry, and `/api/super-admin/master-data/**` endpoints; system default materials (`MATTI`, `KANKAR`, `SAND`, etc.) remain read-only Flyway-seeded defaults (`business_id = NULL` in `master_load_types`) while each Tractor Owner manages their own Master Data cleanly.
