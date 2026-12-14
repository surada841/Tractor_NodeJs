# ADR-003: Remove `Business Status` Column from Super Admin User Management

- **Status:** Implemented (2026-12-10)
- **Context:** `/super-admin/users` displayed both `Owner Status` and `Business Status` (`Platform Active` / `Active` / `Inactive`), duplicating `/super-admin/businesses`.
- **Decision:** Removed `Business Status` column from desktop table and business status badge from mobile cards in `monthly_Expo/src/routes/super-admin/users.tsx`, retaining `Assigned Business` link and `Owner Status`.
