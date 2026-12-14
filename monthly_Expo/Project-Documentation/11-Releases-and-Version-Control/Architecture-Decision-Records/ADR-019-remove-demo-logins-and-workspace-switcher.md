# ADR-019: Remove Cross-Owner Switcher, 1-Click Demo Logins & Demo Mode Labels

- **Status:** Approved (2026-12-12)
- **Decision:**
  1. Remove the **Switch Business Workspace** multi-owner account switcher (`Surya Rao`, `Kiran Naidu`, `Anitha Sharma`) from the Business Owner `AppShell` profile dropdown (`src/components/tractor/app-shell.tsx`) so authenticated Business Owners remain strictly scoped to their own workspace (menu displays only **Business Settings**, when enabled in `ownerAllowedModules`, and **Sign out**).
  2. Remove the **Demo Accounts (1-Click)** login bar (`Super Admin` / sample owner quick-login buttons and demo passwords) from `/login` (`src/routes/login.tsx`) so users authenticate strictly via registered Email/Mobile + Password or Registration + OTP.
  3. Remove the **`Demo Mode`** badge/text from the `/login` header card (shared across Login & Registration tabs) and from the Business Owner sidebar badge in `AppShell`.
