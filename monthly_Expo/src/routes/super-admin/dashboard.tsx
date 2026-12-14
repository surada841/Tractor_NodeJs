import { useMemo } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  Activity,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  IndianRupee,
  PauseCircle,
  Truck,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { BusinessStatusBadge, formatExpenseType } from "@/components/tractor/status-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useDemoStore } from "@/lib/tractor/demo-store";
import {
  getBusinessSummary,
  getPlatformExpenseBreakdown,
  getPlatformMonthlySeries,
  getPlatformRegistrationGrowth,
} from "@/lib/tractor/finance";
import { formatDate, formatINR } from "@/lib/tractor/format";
import type { ExpenseType } from "@/lib/tractor/types";

export const Route = createFileRoute("/super-admin/dashboard")({
  head: () => ({
    meta: [{ title: "Super Admin Dashboard — monthly_Expo" }],
  }),
  component: SuperAdminDashboardPage,
});

const PIE_COLORS = ["#4f46e5", "#f97316", "#10b981", "#0ea5e9", "#ec4899", "#64748b"];

function SuperAdminDashboardPage() {
  const { businesses, accounts } = useDemoStore();

  const kpis = useMemo(() => {
    const activeBusinesses = businesses.filter((b) => b.status === "ACTIVE").length;
    const inactiveBusinesses = businesses.filter((b) => b.status === "INACTIVE").length;

    let totalCustomers = 0;
    let totalBookings = 0;
    let totalIncome = 0;
    let totalExpenses = 0;
    let totalReceivables = 0;

    for (const biz of businesses) {
      const summary = getBusinessSummary(biz.data);
      totalCustomers += summary.customerCount;
      totalBookings += summary.bookingCount;
      totalIncome += summary.totalCollected;
      totalExpenses += summary.totalExpenses;
      totalReceivables += summary.outstandingReceivables;
    }

    return {
      totalBusinesses: businesses.length,
      activeBusinesses,
      inactiveBusinesses,
      totalUsers: accounts.length,
      totalCustomers,
      totalBookings,
      totalIncome,
      totalExpenses,
      totalReceivables,
    };
  }, [accounts.length, businesses]);

  const registrationGrowth = useMemo(
    () => getPlatformRegistrationGrowth(businesses, 6),
    [businesses],
  );

  const monthlyComparison = useMemo(() => getPlatformMonthlySeries(businesses, 6), [businesses]);

  const businessBreakdown = useMemo(
    () =>
      businesses.map((biz) => {
        const s = getBusinessSummary(biz.data);
        return {
          name: biz.data.settings.businessName.split(" ").slice(0, 2).join(" "),
          income: s.totalCollected,
          expenses: s.totalExpenses,
        };
      }),
    [businesses],
  );

  const expenseBreakdown = useMemo(
    () =>
      getPlatformExpenseBreakdown(businesses)
        .map((item) => ({
          ...item,
          label: formatExpenseType(item.name as ExpenseType),
        }))
        .sort((a, b) => b.value - a.value),
    [businesses],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Global Platform Dashboard
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Real-time overview across all registered tractor & earthmoving businesses.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link to="/super-admin/audit-logs">Audit Report</Link>
          </Button>
          <Button className="bg-indigo-600 hover:bg-indigo-700" asChild>
            <Link to="/super-admin/businesses">
              Manage Businesses
              <ArrowUpRight className="ml-1.5 size-4" />
            </Link>
          </Button>
        </div>
      </div>

      {/* 9 Platform KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 pb-1 sm:p-5 sm:pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-xs">
              Total Businesses
            </CardTitle>
            <Building2 className="size-4 text-indigo-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-5 sm:pt-0">
            <div className="text-xl font-bold sm:text-2xl">{kpis.totalBusinesses}</div>
            <p className="text-[11px] text-slate-500 sm:text-xs">Registered accounts</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 pb-1 sm:p-5 sm:pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-xs">
              Active Businesses
            </CardTitle>
            <CheckCircle2 className="size-4 text-emerald-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-5 sm:pt-0">
            <div className="text-xl font-bold text-emerald-700 sm:text-2xl">
              {kpis.activeBusinesses}
            </div>
            <p className="text-[11px] text-slate-500 sm:text-xs">Operating on platform</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 pb-1 sm:p-5 sm:pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-xs">
              Inactive Businesses
            </CardTitle>
            <PauseCircle className="size-4 text-slate-500" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-5 sm:pt-0">
            <div className="text-xl font-bold text-slate-700 sm:text-2xl">
              {kpis.inactiveBusinesses}
            </div>
            <p className="text-[11px] text-slate-500 sm:text-xs">Deactivated accounts</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 pb-1 sm:p-5 sm:pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-xs">
              Registered Users
            </CardTitle>
            <UserCheck className="size-4 text-blue-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-5 sm:pt-0">
            <div className="text-xl font-bold sm:text-2xl">{kpis.totalUsers}</div>
            <p className="text-[11px] text-slate-500 sm:text-xs">Admins & business owners</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 pb-1 sm:p-5 sm:pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-xs">
              Total Customers
            </CardTitle>
            <Users className="size-4 text-teal-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-5 sm:pt-0">
            <div className="text-xl font-bold sm:text-2xl">{kpis.totalCustomers}</div>
            <p className="text-[11px] text-slate-500 sm:text-xs">Across all businesses</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 pb-1 sm:p-5 sm:pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-xs">
              Total Bookings
            </CardTitle>
            <Truck className="size-4 text-amber-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-5 sm:pt-0">
            <div className="text-xl font-bold sm:text-2xl">{kpis.totalBookings}</div>
            <p className="text-[11px] text-slate-500 sm:text-xs">Platform load bookings</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 pb-1 sm:p-5 sm:pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-xs">
              Vehicle Income
            </CardTitle>
            <TrendingUp className="size-4 text-emerald-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-5 sm:pt-0">
            <div className="truncate text-lg font-bold text-emerald-700 sm:text-2xl">
              {formatINR(kpis.totalIncome)}
            </div>
            <p className="text-[11px] text-slate-500 sm:text-xs">Total collected platform-wide</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 pb-1 sm:p-5 sm:pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-xs">
              Vehicle Expenses
            </CardTitle>
            <TrendingDown className="size-4 text-rose-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-5 sm:pt-0">
            <div className="truncate text-lg font-bold text-rose-700 sm:text-2xl">
              {formatINR(kpis.totalExpenses)}
            </div>
            <p className="text-[11px] text-slate-500 sm:text-xs">Total operating costs</p>
          </CardContent>
        </Card>

        <Card className="col-span-2 sm:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 pb-1 sm:p-5 sm:pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-xs">
              Outstanding Receivables
            </CardTitle>
            <IndianRupee className="size-4 text-amber-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-5 sm:pt-0">
            <div className="truncate text-lg font-bold text-amber-700 sm:text-2xl">
              {formatINR(kpis.totalReceivables)}
            </div>
            <p className="text-[11px] text-slate-500 sm:text-xs">Pending customer dues</p>
          </CardContent>
        </Card>
      </div>

      {/* 4 Interactive Visualizations */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-3">
            <CardTitle className="text-base">1. Business Registration Growth</CardTitle>
            <CardDescription>Cumulative & monthly onboarded businesses</CardDescription>
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="h-60 w-full sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={registrationGrowth}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: "8px", borderColor: "#e2e8f0" }} />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="totalBusinesses"
                    name="Total Businesses"
                    stroke="#4f46e5"
                    fill="#4f46e5"
                    fillOpacity={0.18}
                  />
                  <Area
                    type="monotone"
                    dataKey="newBusinesses"
                    name="New Signups"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.22}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-3">
            <CardTitle className="text-base">
              2. Monthly Income vs Expenses (All Businesses)
            </CardTitle>
            <CardDescription>Platform-wide 6-month cash flow</CardDescription>
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="h-60 w-full sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyComparison}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value) => formatINR(Number(value ?? 0))}
                    contentStyle={{ borderRadius: "8px", borderColor: "#e2e8f0" }}
                  />
                  <Legend />
                  <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#f97316" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-3">
            <CardTitle className="text-base">3. Business-wise Income Breakdown</CardTitle>
            <CardDescription>Collected income vs operating expenses per business</CardDescription>
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="h-60 w-full sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={businessBreakdown}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value) => formatINR(Number(value ?? 0))}
                    contentStyle={{ borderRadius: "8px", borderColor: "#e2e8f0" }}
                  />
                  <Legend />
                  <Bar dataKey="income" name="Collected" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-3">
            <CardTitle className="text-base">4. Platform Expense Categories</CardTitle>
            <CardDescription>Distribution across all vehicle fleets</CardDescription>
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="grid items-center gap-3 sm:grid-cols-2">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseBreakdown}
                      dataKey="value"
                      nameKey="label"
                      innerRadius={44}
                      outerRadius={76}
                      paddingAngle={3}
                    >
                      {expenseBreakdown.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={PIE_COLORS[idx % PIE_COLORS.length] ?? "#64748b"}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatINR(Number(value ?? 0))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 text-xs">
                {expenseBreakdown.map((entry, idx) => (
                  <div key={entry.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 truncate">
                      <span
                        className="inline-block size-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] ?? "#64748b",
                        }}
                      />
                      <span className="truncate">{entry.label}</span>
                    </span>
                    <span className="shrink-0 font-semibold">{formatINR(entry.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Businesses Snapshot */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between p-4 sm:p-6">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="size-4 text-indigo-600" />
              Registered Businesses Snapshot
            </CardTitle>
            <CardDescription>Click any business to inspect its full operations</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/super-admin/businesses">
              View All
              <ArrowUpRight className="ml-1 size-4" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-2.5 p-4 pt-0 sm:p-6 sm:pt-0">
          {businesses.map((biz) => {
            const summary = getBusinessSummary(biz.data);
            return (
              <div
                key={biz.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to="/super-admin/businesses/$businessId"
                      params={{ businessId: biz.id }}
                      search={{ tab: "overview" }}
                      className="text-sm font-semibold text-slate-900 hover:text-indigo-700 hover:underline"
                    >
                      {biz.data.settings.businessName}
                    </Link>
                    <BusinessStatusBadge status={biz.status} />
                  </div>
                  <p className="text-xs text-slate-500">
                    Owner: {biz.data.settings.ownerName} • Registered {formatDate(biz.registeredAt)}{" "}
                    • {summary.customerCount} customers • {summary.bookingCount} bookings
                  </p>
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="text-left sm:text-right">
                    <p className="text-xs font-semibold text-emerald-700">
                      Income: {formatINR(summary.totalCollected)}
                    </p>
                    <p className="text-xs text-rose-700">
                      Expenses: {formatINR(summary.totalExpenses)}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/super-admin/businesses/$businessId" params={{ businessId: biz.id }}>
                      Inspect
                    </Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
