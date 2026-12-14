# ADR-016: Role-Wide Owner Module Access, Locked Business Profile & Fixed Super Admin Identity

- **Status:** Approved (2026-12-12)
- **Decision:**
  1. Move Tractor Owner **Module Access** out of individual business rows into `platform_settings.owner_allowed_modules` (controlled via a single **Module Access** button beside **Register Tractor Owner** in `/super-admin/businesses`), applying uniformly across the entire `BUSINESS_OWNER` role (`PUT /api/super-admin/owner-modules`).
  2. Remove the `Demo Accounts & Session` and `Reset Demo Data` cards from Business Owner `/settings`, and lock registered business profile fields (`businessName`, `ownerName`, `email`, `address`) so only **Business Mobile** is editable after registration.
  3. Set the canonical Super Admin identity to name **`Surada Ganesh`** and email **`suradaganesh841@gmail.com`**.
