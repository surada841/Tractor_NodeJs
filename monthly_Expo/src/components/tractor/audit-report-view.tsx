import { useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Eye,
  LogIn,
  RotateCcw,
  Search,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { downloadCsv } from "@/lib/tractor/csv";
import { useDemoStore } from "@/lib/tractor/demo-store";
import { todayISO } from "@/lib/tractor/format";
import type { AuditLogChange, AuditLogEntry } from "@/lib/tractor/types";

function normalizeChanges(changes: AuditLogEntry["changes"]): AuditLogChange[] {
  if (!changes) return [];
  if (Array.isArray(changes)) {
    return changes.map((c) => ({
      fieldName: String(c.fieldName ?? "detail"),
      oldValue: c.oldValue == null ? null : String(c.oldValue),
      newValue: c.newValue == null ? null : String(c.newValue),
    }));
  }
  return Object.entries(changes).map(([key, val]) => {
    if (val && typeof val === "object" && ("oldValue" in val || "newValue" in val || "from" in val || "to" in val)) {
      const obj = val as Record<string, unknown>;
      const oldVal = obj["oldValue"] ?? obj["from"];
      const newVal = obj["newValue"] ?? obj["to"];
      return {
        fieldName: key,
        oldValue: oldVal == null ? null : String(oldVal),
        newValue: newVal == null ? null : String(newVal),
      };
    }
    return {
      fieldName: key,
      oldValue: null,
      newValue: typeof val === "string" ? val : JSON.stringify(val),
    };
  });
}

const timestampFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return timestampFormatter.format(date);
}

function actionBadgeClass(entry: AuditLogEntry): string {
  if (entry.outcome === "DENIED" || entry.outcome === "FAILURE") {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }
  if (entry.action.startsWith("LOGIN")) {
    return "border-indigo-200 bg-indigo-50 text-indigo-700";
  }
  if (entry.action === "CREATE" || entry.action === "REGISTER_VERIFIED" || entry.action === "ACTIVATE") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (entry.action === "DELETE" || entry.action === "DEACTIVATE") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
}

interface AuditReportViewProps {
  mode: "SUPER_ADMIN" | "BUSINESS_OWNER";
}

export function AuditReportView({ mode }: AuditReportViewProps) {
  const { accounts, activeBusiness, auditLogs, businesses, session } = useDemoStore();
  const [search, setSearch] = useState("");
  const [ownerFilter, setOwnerFilter] = useState("ALL");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);

  const ownerOptions = useMemo(() => {
    const bizMap = new Map(businesses.map((b) => [b.id, b.data.settings.businessName]));
    return accounts
      .filter((a) => a.role === "BUSINESS_OWNER")
      .map((a) => ({
        userId: a.id,
        label: `${a.name} — ${a.businessId ? (bizMap.get(a.businessId) ?? a.email) : a.email}`,
        businessId: a.businessId,
      }));
  }, [accounts, businesses]);

  const scopedLogs = useMemo(() => {
    if (mode === "SUPER_ADMIN") return auditLogs;
    return auditLogs.filter(
      (entry) =>
        (activeBusiness?.id && entry.targetBusinessId === activeBusiness.id) ||
        (session?.id && entry.actorUserId === session.id),
    );
  }, [activeBusiness?.id, auditLogs, mode, session?.id]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedLogs.filter((entry) => {
      if (mode === "SUPER_ADMIN" && ownerFilter !== "ALL") {
        const selectedOwner = ownerOptions.find((o) => o.userId === ownerFilter);
        const matchesUser = entry.actorUserId === ownerFilter;
        const matchesBiz =
          selectedOwner?.businessId && entry.targetBusinessId === selectedOwner.businessId;
        if (!matchesUser && !matchesBiz) return false;
      }

      if (actionFilter === "LOGINS") {
        if (!entry.action.startsWith("LOGIN") && entry.action !== "LOGOUT") {
          return false;
        }
      } else if (actionFilter === "CRUD") {
        if (
          !["CREATE", "UPDATE", "COMPLETE_DELIVERY", "DELETE"].includes(entry.action)
        ) {
          return false;
        }
      } else if (actionFilter !== "ALL" && entry.action !== actionFilter) {
        return false;
      }

      if (!q) return true;
      return (
        entry.actorName.toLowerCase().includes(q) ||
        (entry.targetBusinessName ?? "").toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.entityType.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.traceId.toLowerCase().includes(q)
      );
    });
  }, [actionFilter, mode, ownerFilter, ownerOptions, scopedLogs, search]);

  const stats = useMemo(() => {
    const totalLogins = filteredLogs.filter((l) => l.action === "LOGIN_SUCCESS").length;
    const crudOps = filteredLogs.filter((l) =>
      ["CREATE", "UPDATE", "COMPLETE_DELIVERY", "DELETE"].includes(l.action),
    ).length;
    const failedOrBlocked = filteredLogs.filter(
      (l) => l.outcome === "FAILURE" || l.outcome === "DENIED",
    ).length;
    return { total: filteredLogs.length, totalLogins, crudOps, failedOrBlocked };
  }, [filteredLogs]);

  const hasFilters =
    search.trim() !== "" || actionFilter !== "ALL" || (mode === "SUPER_ADMIN" && ownerFilter !== "ALL");

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Audit Report
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            {mode === "SUPER_ADMIN"
              ? "Track who logged in, exact login timestamps, and all CRUD actions across every Tractor Owner."
              : "Review your workspace login history, timestamps, and every create, edit, and delete operation."}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            downloadCsv(`audit-logs-${todayISO()}.csv`, [
              [
                "Timestamp",
                "Trace ID",
                "Actor Name",
                "Role",
                "Business",
                "Action",
                "Entity Type",
                "Entity ID",
                "Summary",
                "Changes (Old -> New)",
                "Outcome",
              ],
              ...filteredLogs.map((l) => [
                l.occurredAt,
                l.traceId,
                l.actorName,
                l.actorRole,
                l.targetBusinessName ?? "Platform",
                l.action,
                l.entityType,
                l.entityId ?? "",
                l.summary,
                l.changes ? JSON.stringify(l.changes) : "",
                l.outcome,
              ]),
            ]);
            toast.success(`Exported ${filteredLogs.length} audit entries`);
          }}
        >
          <Download className="mr-1.5 size-4" />
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Events</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{stats.total}</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <ClipboardList className="size-4" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Successful Logins</p>
              <p className="mt-1 text-2xl font-bold text-indigo-700">{stats.totalLogins}</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <LogIn className="size-4" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-slate-500">CRUD Operations</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">{stats.crudOps}</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Activity className="size-4" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Blocked / Failed</p>
              <p className="mt-1 text-2xl font-bold text-rose-700">{stats.failedOrBlocked}</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <ShieldAlert className="size-4" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="border-b border-slate-100 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder={
                  mode === "SUPER_ADMIN"
                    ? "Search Tractor Owner name, business, action, or details..."
                    : "Search action, booking/customer/expense details..."
                }
                className="h-10 pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex lg:items-center">
              {mode === "SUPER_ADMIN" && (
                <Select value={ownerFilter} onValueChange={setOwnerFilter}>
                  <SelectTrigger className="h-10 w-full lg:w-64">
                    <SelectValue placeholder="Filter Tractor Owner" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Tractor Owners</SelectItem>
                    {ownerOptions.map((owner) => (
                      <SelectItem key={owner.userId} value={owner.userId}>
                        {owner.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger className="h-10 w-full lg:w-48">
                  <SelectValue placeholder="All Activity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Activity</SelectItem>
                  <SelectItem value="LOGINS">Logins & Sessions</SelectItem>
                  <SelectItem value="CRUD">All CRUD Operations</SelectItem>
                  <SelectItem value="CREATE">Creates Only</SelectItem>
                  <SelectItem value="UPDATE">Updates Only</SelectItem>
                  <SelectItem value="COMPLETE_DELIVERY">Deliveries Completed</SelectItem>
                  <SelectItem value="DELETE">Deletes Only</SelectItem>
                  <SelectItem value="ACTIVATE">Activations</SelectItem>
                  <SelectItem value="DEACTIVATE">Deactivations</SelectItem>
                  <SelectItem value="PASSWORD_CHANGED">Password Changes</SelectItem>
                  <SelectItem value="PASSWORD_RESET">Admin Password Resets</SelectItem>
                  <SelectItem value="LOGIN_FAILED">Failed Logins</SelectItem>
                  <SelectItem value="LOGIN_BLOCKED_INACTIVE">Blocked Logins (Deactivated)</SelectItem>
                </SelectContent>
              </Select>

              {hasFilters && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setOwnerFilter("ALL");
                    setActionFilter("ALL");
                  }}
                >
                  <RotateCcw className="mr-1.5 size-3.5" />
                  Clear
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80">
                  <TableHead>Date & Time</TableHead>
                  <TableHead>User / Role</TableHead>
                  {mode === "SUPER_ADMIN" && <TableHead>Business</TableHead>}
                  <TableHead>Action</TableHead>
                  <TableHead>Module</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>Outcome</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={mode === "SUPER_ADMIN" ? 7 : 6}
                      className="py-12 text-center text-sm text-slate-500"
                    >
                      No audit events match your current filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLogs.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3 text-slate-400" />
                          {formatTimestamp(entry.occurredAt)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-medium text-slate-900">{entry.actorName}</p>
                        <p className="text-[11px] text-slate-500">{entry.actorRole}</p>
                      </TableCell>
                      {mode === "SUPER_ADMIN" && (
                        <TableCell className="text-xs font-medium text-slate-700">
                          {entry.targetBusinessName ?? "Platform"}
                        </TableCell>
                      )}
                      <TableCell className="whitespace-nowrap">
                        <Badge className={actionBadgeClass(entry)}>{entry.action}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {entry.entityType}
                      </TableCell>
                      <TableCell className="max-w-md text-xs text-slate-700">
                        <button
                          type="button"
                          onClick={() => setSelectedEntry(entry)}
                          className="group flex w-full items-start justify-between gap-2 rounded-md px-2 py-1 text-left transition-colors hover:bg-slate-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-slate-400"
                          title="Click to view full audit details"
                        >
                          <span className="line-clamp-2">{entry.summary}</span>
                          <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-indigo-600 group-hover:underline">
                            <Eye className="size-3.5" />
                            View
                          </span>
                        </button>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge
                          variant="outline"
                          className={
                            entry.outcome === "SUCCESS"
                              ? "border-emerald-200 text-emerald-700"
                              : "border-rose-200 text-rose-700"
                          }
                        >
                          <CheckCircle2 className="mr-1 size-3" />
                          {entry.outcome}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={selectedEntry !== null} onOpenChange={(open) => !open && setSelectedEntry(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          {selectedEntry && (() => {
            const changeRows = normalizeChanges(selectedEntry.changes);
            return (
              <>
                <DialogHeader>
                  <DialogTitle className="flex flex-wrap items-center gap-2 text-base sm:text-lg">
                    <span>Audit Event Details</span>
                    <Badge className={actionBadgeClass(selectedEntry)}>{selectedEntry.action}</Badge>
                    <Badge
                      variant="outline"
                      className={
                        selectedEntry.outcome === "SUCCESS"
                          ? "border-emerald-200 text-emerald-700"
                          : "border-rose-200 text-rose-700"
                      }
                    >
                      {selectedEntry.outcome}
                    </Badge>
                  </DialogTitle>
                  <DialogDescription className="flex items-center gap-1.5 text-xs">
                    <Clock className="size-3.5" />
                    {formatTimestamp(selectedEntry.occurredAt)}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs">
                    <div>
                      <span className="text-slate-500">Module: </span>
                      <span className="font-mono font-semibold text-slate-900">
                        {selectedEntry.entityType}
                      </span>
                    </div>
                    {selectedEntry.errorCode && (
                      <div>
                        <span className="text-slate-500">Error Code: </span>
                        <span className="font-mono font-semibold text-rose-700">
                          {selectedEntry.errorCode}
                        </span>
                      </div>
                    )}
                  </div>

                  {(selectedEntry.customerName ||
                    selectedEntry.customerVillage ||
                    selectedEntry.customerMobile) && (
                    <div className="grid grid-cols-1 gap-3 rounded-lg border border-amber-200 bg-amber-50/50 p-3 text-xs sm:grid-cols-3">
                      <div>
                        <p className="text-slate-500">Customer Name</p>
                        <p className="font-semibold text-slate-900">
                          {selectedEntry.customerName || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Village</p>
                        <p className="font-medium text-slate-900">
                          {selectedEntry.customerVillage || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Mobile</p>
                        <p className="font-medium text-slate-900">
                          {selectedEntry.customerMobile ? `+91 ${selectedEntry.customerMobile}` : "—"}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Customer & Action Details
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-900">
                      {selectedEntry.summary}
                    </p>
                  </div>

                  {changeRows.length > 0 && (
                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Recorded Changes & Activity Detail
                      </p>
                      <div className="overflow-x-auto rounded-lg border border-slate-200">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-slate-50">
                              <TableHead className="text-xs">Field</TableHead>
                              <TableHead className="text-xs">Previous Value</TableHead>
                              <TableHead className="text-xs">New Value</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {changeRows.map((change, idx) => (
                              <TableRow key={`${change.fieldName}-${idx}`}>
                                <TableCell className="whitespace-nowrap font-mono text-xs font-medium text-slate-700">
                                  {change.fieldName}
                                </TableCell>
                                <TableCell className="break-words text-xs text-slate-600">
                                  {change.oldValue ?? "—"}
                                </TableCell>
                                <TableCell className="break-words text-xs font-medium text-slate-900">
                                  {change.newValue ?? "—"}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}
                </div>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setSelectedEntry(null)}>
                    Close
                  </Button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
