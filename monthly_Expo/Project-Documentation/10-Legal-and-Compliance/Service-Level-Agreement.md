# Service Level Agreement (SLA)

| Metric | Production Target | Notes |
| :--- | :--- | :--- |
| **Monthly Uptime** | **99.5%** | Excludes scheduled maintenance windows announced 24h in advance. |
| **Planned Maintenance** | Off-peak (00:00–04:00 IST) | Zero-downtime rolling upgrades preferred. |
| **RPO (Data Loss Max)** | **<= 5 minutes** | PostgreSQL WAL PITR snapshots. |
| **RTO (Recovery Time)** | **<= 60 minutes** | Automated container redeploy + DB failover/restore. |
| **Support Response (P1 Outage)** | **< 2 hours** | Critical login or ledger unavailability. |
| **Support Response (P2/P3)** | **< 1 business day** | UI bugs, CSV questions, password resets. |
