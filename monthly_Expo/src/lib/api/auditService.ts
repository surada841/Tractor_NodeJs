import type { AuditLogEntry } from "@/lib/tractor/types";
import { apiGet } from "./client";

export interface AuditLogFilter {
  businessId?: string;
  actorUserId?: string;
  action?: string;
  entityType?: string;
  search?: string;
  from?: string;
  to?: string;
  traceId?: string;
}

function buildAuditQuery(filter?: AuditLogFilter, includeAdminFields = false): string {
  const params = new URLSearchParams();
  if (includeAdminFields) {
    if (filter?.businessId) params.set("businessId", filter.businessId);
    if (filter?.actorUserId) params.set("actorUserId", filter.actorUserId);
    if (filter?.traceId) params.set("traceId", filter.traceId);
  }
  if (filter?.action) params.set("action", filter.action);
  if (filter?.entityType) params.set("entityType", filter.entityType);
  if (filter?.search) params.set("search", filter.search);
  if (filter?.from) params.set("from", filter.from);
  if (filter?.to) params.set("to", filter.to);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export const auditService = {
  listMyAuditLogs: (filter?: AuditLogFilter) =>
    apiGet<AuditLogEntry[]>(`/audit-logs${buildAuditQuery(filter, false)}`),
  listPlatformAuditLogs: (filter?: AuditLogFilter) =>
    apiGet<AuditLogEntry[]>(`/super-admin/audit-logs${buildAuditQuery(filter, true)}`),
};
