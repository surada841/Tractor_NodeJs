import { useMemo, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  BarChart3,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  Fuel,
  KeyRound,
  MoreHorizontal,
  PauseCircle,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  Truck,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { BusinessStatusBadge } from "@/components/tractor/status-badges";
import {
  ManageSubscriptionDialog,
  ModuleAccessDialog,
  RegisterOwnerDialog,
  ResetOwnerPasswordDialog,
} from "@/components/tractor/super-admin-business-modals";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { getAllowedOwnerModules, useDemoStore } from "@/lib/tractor/demo-store";
import { formatDate, monthLabel, todayISO } from "@/lib/tractor/format";
import { OWNER_MODULES, type BusinessStatus, type RegisteredBusiness } from "@/lib/tractor/types";

export const Route = createFileRoute("/super-admin/businesses/")({
  head: () => ({
    meta: [{ title: "Businesses — Super Admin" }],
  }),
  component: SuperAdminBusinessesPage,
});

function SuperAdminBusinessesPage() {
  const { accounts, businesses, platformSettings, setBusinessStatus, runSubscriptionExpirySweep } =
    useDemoStore();
  const navigate = useNavigate();

  const [businessSearch, setBusinessSearch] = useState("");
  const [ownerSearch, setOwnerSearch] = useState("");
  const [monthFilter, setMonthFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [pendingToggle, setPendingToggle] = useState<{
    business: RegisteredBusiness;
    nextStatus: BusinessStatus;
  } | null>(null);
  const [resetBiz, setResetBiz] = useState<RegisteredBusiness | null>(null);
  const [subscriptionBiz, setSubscriptionBiz] = useState<RegisteredBusiness | null>(null);
  const [moduleAccessOpen, setModuleAccessOpen] = useState(false);
  const [createOwnerOpen, setCreateOwnerOpen] = useState(false);

  const ownerAllowedCount = getAllowedOwnerModules(platformSettings).length;

  const ownerById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const registrationMonths = useMemo(() => {
    const months = new Set(businesses.map((b) => b.registeredAt.slice(0, 7)));
    return [...months].sort((a, b) => b.localeCompare(a));
  }, [businesses]);

  const rows = useMemo(() => {
    const bq = businessSearch.trim().toLowerCase();
    const oq = ownerSearch.trim().toLowerCase();
    return businesses
      .map((business) => ({
        business,
        owner: ownerById.get(business.ownerUserId),
      }))
      .filter(({ business }) => {
        if (statusFilter !== "ALL" && business.status !== statusFilter) return false;
        if (monthFilter !== "ALL" && business.registeredAt.slice(0, 7) !== monthFilter) {
          return false;
        }
        if (bq && !business.data.settings.businessName.toLowerCase().includes(bq)) {
          return false;
        }
        if (oq && !business.data.settings.ownerName.toLowerCase().includes(oq)) {
          return false;
        }
        return true;
      });
  }, [businessSearch, businesses, monthFilter, ownerById, ownerSearch, statusFilter]);

  const handleConfirmToggle = () => {
    if (!pendingToggle) return;
    setBusinessStatus(pendingToggle.business.id, pendingToggle.nextStatus);
    const label = pendingToggle.nextStatus === "ACTIVE" ? "activated" : "deactivated";
    toast.success(`${pendingToggle.business.data.settings.businessName} ${label}`);
    setPendingToggle(null);
  };

  const openBusinessTab = (
    businessId: string,
    tab: "overview" | "customers" | "bookings" | "payments" | "expenses" | "reports",
  ) => {
    void navigate({
      to: "/super-admin/businesses/$businessId",
      params: { businessId },
      search: { tab },
    });
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Registered Businesses
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Register owners, manage subscriptions & auto-expiry, control owner module visibility,
            reset passwords, and inspect tenants.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-slate-600">
            Showing {rows.length} of {businesses.length}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const expiredCount = runSubscriptionExpirySweep();
              if (expiredCount > 0) {
                toast.warning(
                  `Expired ${expiredCount} overdue subscription(s) and deactivated owner access.`,
                );
              } else {
                toast.success("All subscriptions checked — no overdue active businesses.");
              }
            }}
          >
            <RefreshCw className="mr-1.5 size-4 text-indigo-600" />
            Run Expiry Check
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              downloadCsv(`businesses-${todayISO()}.csv`, [
                [
                  "Business ID",
                  "Business Name",
                  "Owner",
                  "Mobile",
                  "Email",
                  "Status",
                  "Subscription Plan",
                  "Subscription Expires",
                  "Registered At",
                ],
                ...rows.map(({ business }) => [
                  business.id,
                  business.data.settings.businessName,
                  business.data.settings.ownerName,
                  business.data.settings.mobile,
                  business.data.settings.email,
                  business.status,
                  business.subscription?.planCode ?? "NONE",
                  business.subscription?.expiresAt ?? "",
                  business.registeredAt,
                ]),
              ]);
              toast.success(`Exported ${rows.length} businesses`);
            }}
          >
            <Download className="mr-1.5 size-4" />
            Export CSV
          </Button>
          <Button
            size="sm"
            className="bg-indigo-600 text-white hover:bg-indigo-700"
            onClick={() => setCreateOwnerOpen(true)}
          >
            <UserPlus className="mr-1.5 size-4" />
            Register Tractor Owner
          </Button>
          <Button
            size="sm"
            className="bg-indigo-600 text-white hover:bg-indigo-700"
            onClick={() => setModuleAccessOpen(true)}
          >
            <ShieldCheck className="mr-1.5 size-4" />
            Module Access ({ownerAllowedCount}/{OWNER_MODULES.length})
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="p-3.5 pb-3 sm:p-6 sm:pb-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="absolute top-2.5 left-3 size-4 text-slate-400" />
              <Input
                placeholder="Filter by Business Name..."
                className="pl-9"
                value={businessSearch}
                onChange={(e) => setBusinessSearch(e.target.value)}
              />
            </div>

            <div className="relative">
              <Search className="absolute top-2.5 left-3 size-4 text-slate-400" />
              <Input
                placeholder="Filter by Owner Name..."
                className="pl-9"
                value={ownerSearch}
                onChange={(e) => setOwnerSearch(e.target.value)}
              />
            </div>

            <Select value={monthFilter} onValueChange={setMonthFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Registration Month" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Registration Months</SelectItem>
                {registrationMonths.map((month) => (
                  <SelectItem key={month} value={month}>
                    {monthLabel(month)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Account Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="ACTIVE">Active Only</SelectItem>
                <SelectItem value="INACTIVE">Inactive Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
          {rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
              <Building2 className="mb-2 size-8 text-slate-300" />
              <p className="text-sm font-medium text-slate-700">No businesses match filters</p>
              <p className="text-xs text-slate-500">
                Try clearing business name, owner, or status filters.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile & Tablet Cards */}
              <div className="space-y-3 lg:hidden">
                {rows.map(({ business }, index) => {
                  const isActive = business.status === "ACTIVE";
                  const sub = business.subscription;
                  const subExpired = sub ? sub.status === "EXPIRED" || sub.expiresAt < todayISO() : false;
                  const subLabelStatus = subExpired ? "EXPIRED" : sub?.status;
                  return (
                    <div
                      key={business.id}
                      className="space-y-3 rounded-lg border border-slate-200 bg-white p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to="/super-admin/businesses/$businessId"
                            params={{ businessId: business.id }}
                            search={{ tab: "overview" }}
                            className="block truncate text-sm font-semibold text-slate-900 hover:text-indigo-700"
                          >
                            {index + 1}. {business.data.settings.businessName}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {business.data.settings.ownerName} • {business.data.settings.mobile}
                          </p>
                          <p className="truncate text-xs text-slate-400">
                            {business.data.settings.email}
                          </p>
                        </div>
                        <BusinessStatusBadge status={business.status} />
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-md bg-slate-50 p-2.5 text-xs">
                        <div>
                          <p className="text-slate-500">Plan</p>
                          <p className="font-semibold">
                            {sub ? `${sub.planCode} (${subLabelStatus})` : "None"}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Registered</p>
                          <p className="font-semibold">{formatDate(business.registeredAt)}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                        <span className="text-slate-500">
                          {sub ? `Exp ${formatDate(sub.expiresAt)}` : `Reg ${formatDate(business.registeredAt)}`}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            onClick={() => openBusinessTab(business.id, "overview")}
                          >
                            View
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            onClick={() => setSubscriptionBiz(business)}
                          >
                            Subscription
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            onClick={() => setResetBiz(business)}
                          >
                            Reset Password
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className={`h-8 text-xs ${isActive ? "border-rose-200 text-rose-600" : "border-emerald-200 text-emerald-700"}`}
                            onClick={() =>
                              setPendingToggle({
                                business,
                                nextStatus: isActive ? "INACTIVE" : "ACTIVE",
                              })
                            }
                          >
                            {isActive ? "Deactivate" : "Activate"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Laptop / Desktop Table */}
              <div className="hidden overflow-x-auto lg:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">S.No.</TableHead>
                      <TableHead>Business Name</TableHead>
                      <TableHead>Owner Name</TableHead>
                      <TableHead>Mobile</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Subscription</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map(({ business }, index) => {
                      const isActive = business.status === "ACTIVE";
                      const sub = business.subscription;
                      const subExpired = sub
                        ? sub.status === "EXPIRED" || sub.expiresAt < todayISO()
                        : false;
                      const subLabelStatus = subExpired ? "EXPIRED" : sub?.status;
                      return (
                        <TableRow key={business.id}>
                          <TableCell className="text-slate-500">{index + 1}</TableCell>
                          <TableCell>
                            <Link
                              to="/super-admin/businesses/$businessId"
                              params={{ businessId: business.id }}
                              search={{ tab: "overview" }}
                              className="font-semibold text-slate-900 hover:text-indigo-700 hover:underline"
                            >
                              {business.data.settings.businessName}
                            </Link>
                          </TableCell>
                          <TableCell>{business.data.settings.ownerName}</TableCell>
                          <TableCell className="font-mono text-xs">
                            {business.data.settings.mobile}
                          </TableCell>
                          <TableCell className="max-w-[150px] truncate text-xs text-slate-600">
                            {business.data.settings.email}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {sub ? (
                              <div className="space-y-0.5">
                                <Badge variant="outline" className="font-mono text-[10px]">
                                  {sub.planCode} • {subLabelStatus}
                                </Badge>
                                <p className="text-[11px] text-slate-500">
                                  Exp {formatDate(sub.expiresAt)}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">None</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <BusinessStatusBadge status={business.status} />
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 gap-1 px-2.5 text-xs"
                                >
                                  Actions
                                  <MoreHorizontal className="size-3.5" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-56">
                                <DropdownMenuItem
                                  onClick={() => openBusinessTab(business.id, "overview")}
                                >
                                  <Eye className="mr-2 size-4" />
                                  View Business Overview
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => openBusinessTab(business.id, "customers")}
                                >
                                  <Users className="mr-2 size-4" />
                                  View Customers
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => openBusinessTab(business.id, "bookings")}
                                >
                                  <Truck className="mr-2 size-4" />
                                  View Bookings
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => openBusinessTab(business.id, "payments")}
                                >
                                  <ReceiptText className="mr-2 size-4" />
                                  View Payments
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => openBusinessTab(business.id, "expenses")}
                                >
                                  <Fuel className="mr-2 size-4" />
                                  View Expenses
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => openBusinessTab(business.id, "reports")}
                                >
                                  <BarChart3 className="mr-2 size-4" />
                                  View Reports
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => setSubscriptionBiz(business)}>
                                  <CreditCard className="mr-2 size-4 text-indigo-600" />
                                  Manage Subscription
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => setResetBiz(business)}>
                                  <KeyRound className="mr-2 size-4 text-amber-600" />
                                  Reset Password
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                {isActive ? (
                                  <DropdownMenuItem
                                    className="text-rose-600 focus:text-rose-600"
                                    onClick={() =>
                                      setPendingToggle({ business, nextStatus: "INACTIVE" })
                                    }
                                  >
                                    <PauseCircle className="mr-2 size-4" />
                                    Deactivate Business
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem
                                    className="text-emerald-700 focus:text-emerald-700"
                                    onClick={() =>
                                      setPendingToggle({ business, nextStatus: "ACTIVE" })
                                    }
                                  >
                                    <CheckCircle2 className="mr-2 size-4" />
                                    Activate Business
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={Boolean(pendingToggle)}
        onOpenChange={(open) => {
          if (!open) setPendingToggle(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingToggle?.nextStatus === "ACTIVE"
                ? "Activate business account?"
                : "Deactivate business account?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingToggle?.nextStatus === "ACTIVE"
                ? `Restores login and operations access for ${pendingToggle?.business.data.settings.businessName}.`
                : `Deactivating ${pendingToggle?.business.data.settings.businessName} blocks owner sign-in while preserving all existing customers, bookings, payments, and expense records.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={
                pendingToggle?.nextStatus === "ACTIVE"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-rose-600 hover:bg-rose-700"
              }
              onClick={handleConfirmToggle}
            >
              {pendingToggle?.nextStatus === "ACTIVE" ? "Activate" : "Deactivate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ResetOwnerPasswordDialog
        business={resetBiz}
        owner={resetBiz ? ownerById.get(resetBiz.ownerUserId) : undefined}
        onClose={() => setResetBiz(null)}
      />

      <ManageSubscriptionDialog
        business={subscriptionBiz}
        onClose={() => setSubscriptionBiz(null)}
      />

      <ModuleAccessDialog
        open={moduleAccessOpen}
        onOpenChange={setModuleAccessOpen}
      />

      <RegisterOwnerDialog open={createOwnerOpen} onOpenChange={setCreateOwnerOpen} />
    </div>
  );
}
