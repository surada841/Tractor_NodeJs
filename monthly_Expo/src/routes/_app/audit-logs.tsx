import { createFileRoute } from "@tanstack/react-router";

import { AuditReportView } from "@/components/tractor/audit-report-view";

export const Route = createFileRoute("/_app/audit-logs")({
  head: () => ({
    meta: [{ title: "Audit Report — Tractor Management" }],
  }),
  component: OwnerAuditReportPage,
});

function OwnerAuditReportPage() {
  return <AuditReportView mode="BUSINESS_OWNER" />;
}
