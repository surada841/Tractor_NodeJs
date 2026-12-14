# Project Overview — Tractor Expo (`monthly_Expo`)

## 1. Executive Summary
**Tractor Expo** is a multi-tenant B2B SaaS ledger and operations platform built for tractor & construction-material haulage businesses (managing dynamic load types & expense categories, customers, load bookings, single & FIFO bulk settlements, immutable QR-verifiable receipts & signed PDFs, vehicle expenses, monthly reports, and SaaS subscriptions in INR) along with a centralized **Super Admin Console** for platform governance.

Currently, the frontend in `monthly_Expo/` is implemented against a browser-persisted demo store (`demo-store.tsx`), with typed API service contracts in `monthly_Expo/src/lib/api/` ready to be backed by **Java 25 LTS + Spring Boot 4.1.3/4.2.0 + PostgreSQL 17** once backend implementation is authorized.

---

## 2. Core Portals & Capabilities

| Portal | Route Prefix | Purpose |
| :--- | :--- | :--- |
| **Authentication Portal** | `/login` | Unified email sign-in for Business Owners & Super Admins, Vaartix OTP-verified Business Owner self-registration (gated by `allowSelfRegistration`), Email OTP Forgot Password for both roles, and compact Demo Accounts strip. |
| **Public Receipt Verification** | `/verify/$transactionId` | Unauthenticated QR verification portal checking authenticity, status (`VERIFIED`, `MISMATCH DETECTED`, `CANCELLED`, `NOT FOUND`), authoritative original amounts, payment confirmation state, and uploaded `.pdf` digital seal verification. |
| **Business Owner Workspace** | `/_app/*` (`/dashboard`, `/bookings`, `/customers`, `/customers/$customerId`, `/expenses`, `/reports`, `/master-data`, `/subscription`, `/audit-logs`, `/settings`) | Subscription countdown, customer ledgers, load bookings, single & FIFO bulk settlements, QR-verifiable receipts + `.pdf` + WhatsApp inside booking/dashboard/customer receipt actions, dynamic Master Data, vehicle expenses, monthly P&L reports, Razorpay subscriptions (`1M`/`3M`/`6M`/`1Y`), UTF-8 CSV exports (including one-click All Data), and tenant activity audit logs. |
| **Super Admin Console** | `/super-admin/*` (`/dashboard`, `/businesses`, `/businesses/$businessId`, `/audit-logs`, `/settings`) | Multi-tenant KPI aggregation, business directory, direct owner registration (no OTP), role-wide Owner Module Access governance, manual subscription plan & expiry overrides, expiry sweep, admin password resets, 6-tab read-only business inspection (including transaction receipt preview), cross-tenant Audit Report, and platform/Razorpay/Vaartix settings. |

---

## 3. Target Architecture Summary

| Layer | Technology |
| :--- | :--- |
| **Web & APK Frontend** | TanStack Start `1.168.61`, React `19.2.0`, TypeScript `5.8.3`, TanStack Router `1.170.42`, Axios `1.15.0`, Recharts `2.15.4`, Tailwind CSS v4, Capacitor Android APK |
| **API Backend *(Target)*** | Java 25 LTS (Temurin `25.0.2`), Spring Boot `4.1.3` / `4.2.0`, Spring Security (stateless JWT), Spring Data JPA |
| **Database *(Target)*** | PostgreSQL `17.x` (`postgres:17-alpine`), Flyway (`spring-boot-starter-flyway` + `flyway-database-postgresql`) |
| **Environments** | `dev` (local Docker PG 17 + JDWP), `test` (Testcontainers PG 17), `preprod` (staging), `prod` (live TLS) |
