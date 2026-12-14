# Use Case Diagrams

## 1. Business Owner Use Cases

```mermaid
flowchart LR
    BO((Business Owner))
    BO --> UC1([Sign In / Register + OTP])
    BO --> UC2([Manage Customers & Ledgers])
    BO --> UC3([Create / Edit Load Bookings])
    BO --> UC4([Complete Load Delivery])
    BO --> UC5([Record Single Booking Payment])
    BO --> UC6([Record Bulk Customer Settlement])
    BO --> UC7([Generate & Print Receipts with Unique Transaction ID & QR])
    BO --> UC19([Download Receipt PDF & Verify PDF Integrity])
    BO --> UC20([Share Verified Receipt on WhatsApp])
    BO --> UC8([Log Vehicle Expenses])
    BO --> UC9([View Monthly Reports & Export CSV])
    BO --> UC10([View Business Settings & Audit Report])
```

## 2. Public Verifier / Customer Use Cases

```mermaid
flowchart LR
    PUB((Customer / Verifier))
    PUB --> UC22([Scan QR & Verify Authentic Receipt /verify/txId])
    PUB --> UC23([Check Payment Confirmation vs Receipt Status])
```

## 3. Super Admin Use Cases

```mermaid
flowchart LR
    SA((Super Admin))
    SA --> UC11([Unified Sign In & Forgot Password OTP])
    SA --> UC12([View Platform KPIs & Growth])
    SA --> UC13([Register Owner, Activate/Deactivate Business & Subscriptions])
    SA --> UC14([Inspect 6-Tab Business Drilldown])
    SA --> UC15([Configure Role-Wide Owner Module Access])
    SA --> UC16([Reset Owner Password Without Old Password])
    SA --> UC17([Monitor Cross-Tenant Audit Report & Export CSV])
    SA --> UC18([Save Platform Support & Razorpay/Vaartix Settings])
```
