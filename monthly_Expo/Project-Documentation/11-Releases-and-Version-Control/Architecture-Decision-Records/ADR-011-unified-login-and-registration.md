# ADR-011: Unified Login and Registration for All Roles

- **Status:** Approved (2026-12-12)
- **Decision:**
  1. Remove the separate Super Admin login portal/tab on `/login` and present exactly two tabs: **Login** and **Registration**.
  2. Both `BUSINESS_OWNER` and `SUPER_ADMIN` sign in through `POST /api/auth/login` using registered email or 10-digit mobile + password; Spring Security & the React router redirect automatically based on `user.role` (`/super-admin/dashboard` vs `/dashboard`).
  3. Remove `/api/auth/super-admin/login` and `authService.superAdminLogin`.
