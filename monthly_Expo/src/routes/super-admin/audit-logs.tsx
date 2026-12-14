import { createFileRoute } from "@tanstack/react-router";

import { AuditReportView } from "@/components/tractor/audit-report-view";

export const Route = createFileRoute("/super-admin/audit-logs")({
  head: () => ({
    meta: [{ title: "Audit Report — Super Admin" }],
  }),
  component: SuperAdminAuditReportPage,
});

function SuperAdminAuditReportPage() {
  return <AuditReportView mode="SUPER_ADMIN" />;
}
