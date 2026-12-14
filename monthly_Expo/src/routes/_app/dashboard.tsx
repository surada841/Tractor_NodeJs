import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  IndianRupee,
  Layers,
  Plus,
  ReceiptText,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import {
  AddPaymentDialog,
  BookingFormDialog,
  BulkPaymentDialog,
} from "@/components/tractor/booking-modals";
import {
  attachReceiptToPayload,
  ReceiptDialog,
  type ReceiptPayload,
} from "@/components/tractor/receipt-dialog";
import {
  DeliveryStatusBadge,
  ExpenseTypeBadge,
  PaymentStatusBadge,
  formatExpenseType,
} from "@/components/tractor/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { exportAllOwnerDataCsv } from "@/lib/tractor/csv";
import { getAllowedOwnerModules, useDemoStore } from "@/lib/tractor/demo-store";
import {
  getBusinessSummary,
  getExpenseBreakdown,
  getMonthlySeries,
  getPaymentStatus,
  getRemainingAmount,
} from "@/lib/tractor/finance";
import { daysRemainingUntil, formatDate, formatINR, todayISO } from "@/lib/tractor/format";
import type { Booking, ExpenseType } from "@/lib/tractor/types";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({
    meta: [{ title: "Dashboard — Tractor Management" }],
  }),
  component: DashboardPage,
});

export function DashboardPage() {
  const {
    data,
    session,
    activeBusiness,
    platformSettings,
    completeDelivery,
    issueBookingReceipt,
    receipts,
  } = useDemoStore();
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [payBooking, setPayBooking] = useState<Booking | null>(null);
  const [receiptPayload, setReceiptPayload] = useState<ReceiptPayload | null>(null);
  const resolvedReceiptPayload = useMemo(
    () => attachReceiptToPayload(receiptPayload, receipts),
    [receiptPayload, receipts],
  );

  const subscription = activeBusiness?.subscription;
  const today = todayISO();
  const daysRemaining = subscription ? daysRemainingUntil(subscription.expiresAt, today) : 0;
  const isSubscriptionExpired = Boolean(
    !subscription || subscription.status === "EXPIRED" || subscription.expiresAt < today,
  );
  const isExpiringSoon = Boolean(!isSubscriptionExpired && daysRemaining <= 5);
  const allowedModules = getAllowedOwnerModules(platformSettings);
  const canAccessSubscription = allowedModules.includes("subscription");
  const canAccessBookings = allowedModules.includes("bookings");
  const canAccessCustomers = allowedModules.includes("customers");
  const canAccessExpenses = allowedModules.includes("expenses");

  const metrics = useMemo(() => {
    const summary = getBusinessSummary(data);
    return {
      totalBilled: summary.totalBilled,
      totalCollected: summary.totalCollected,
      totalReceivables: summary.outstandingReceivables,
      totalExpenses: summary.totalExpenses,
      netProfit: summary.netProfit,
      pendingDeliveries: summary.pendingDeliveries,
      totalLoads: summary.totalLoads,
    };
  }, [data]);

  const monthlySeries = useMemo(() => getMonthlySeries(data, 6), [data]);
  const expenseBreakdown = useMemo(
    () => getExpenseBreakdown(data).sort((a, b) => b.value - a.value),
    [data],
  );

  const customerMap = useMemo(
    () => new Map(data.customers.map((c) => [c.id, c])),
    [data.customers],
  );

  const recentBookings = useMemo(
    () => [...data.bookings].sort((a, b) => b.bookingDate.localeCompare(a.bookingDate)).slice(0, 6),
    [data.bookings],
  );

  const recentExpenses = useMemo(
    () => [...data.expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    [data.expenses],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Welcome back, {session?.name}
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Overview of {data.settings.businessName} — {metrics.totalLoads} total loads across{" "}
            {data.customers.length} customers.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Button
            variant="outline"
            className="col-span-2 w-full sm:w-auto"
            onClick={() => {
              const filename = exportAllOwnerDataCsv(data);
              toast.success(`Downloaded full backup: ${filename}`);
            }}
          >
            <Download className="mr-1.5 size-4 text-slate-600" />
            Export All CSV
          </Button>
          {canAccessBookings && (
            <>
              <Button
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => setBulkModalOpen(true)}
              >
                <Layers className="mr-1.5 size-4 text-amber-600" />
                Bulk Pay
              </Button>
              <Button className="w-full sm:w-auto" onClick={() => setBookingModalOpen(true)}>
                <Plus className="mr-1.5 size-4" />
                New Booking
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Subscription Access & Plan Expiry Countdown */}
      {subscription && (
        <Card
          className={
            isSubscriptionExpired
              ? "border-rose-200 bg-rose-50/70"
              : isExpiringSoon
                ? "border-amber-300 bg-amber-50/70"
                : "border-emerald-200 bg-emerald-50/60"
          }
        >
          <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg ${
                  isSubscriptionExpired
                    ? "bg-rose-100 text-rose-700"
                    : isExpiringSoon
                      ? "bg-amber-100 text-amber-700"
                      : "bg-emerald-100 text-emerald-700"
                }`}
              >
                <CalendarClock className="size-5" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {subscription.planLabel}
                  </span>
                  <Badge
                    className={
                      isSubscriptionExpired
                        ? "bg-rose-600 text-white hover:bg-rose-600"
                        : isExpiringSoon
                          ? "bg-amber-500 text-slate-950 hover:bg-amber-500"
                          : "bg-emerald-600 text-white hover:bg-emerald-600"
                    }
                  >
                    {isSubscriptionExpired
                      ? "Expired — Account Deactivated"
                      : daysRemaining === 0
                        ? "Last Day Today"
                        : `${daysRemaining} ${daysRemaining === 1 ? "day" : "days"} left to use`}
                  </Badge>
                </div>
                <p className="text-xs text-slate-600">
                  Last Date of Plan:{" "}
                  <strong className="text-slate-900">{formatDate(subscription.expiresAt)}</strong>{" "}
                  <span className="text-slate-400">({subscription.expiresAt})</span> • Account
                  automatically deactivates after this date unless renewed.
                </p>
              </div>
            </div>
            {canAccessSubscription && (
              <Button
                size="sm"
                variant={isSubscriptionExpired || isExpiringSoon ? "default" : "outline"}
                className="shrink-0"
                asChild
              >
                <Link to="/subscription">
                  <CreditCard className="mr-1.5 size-3.5" />
                  {isSubscriptionExpired ? "Renew Plan" : "Manage Plan"}
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-xs">
              Collected
            </CardTitle>
            <TrendingUp className="size-4 shrink-0 text-emerald-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
            <div className="truncate text-base font-bold text-slate-900 sm:text-2xl">
              {formatINR(metrics.totalCollected)}
            </div>
            <p className="mt-1 truncate text-[11px] text-slate-500 sm:text-xs">
              Billed: {formatINR(metrics.totalBilled)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-xs">
              Expenses
            </CardTitle>
            <TrendingDown className="size-4 shrink-0 text-rose-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
            <div className="truncate text-base font-bold text-slate-900 sm:text-2xl">
              {formatINR(metrics.totalExpenses)}
            </div>
            <p className="mt-1 truncate text-[11px] text-slate-500 sm:text-xs">
              {data.expenses.length} logged entries
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-xs">
              Net Profit
            </CardTitle>
            <Wallet className="size-4 shrink-0 text-blue-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
            <div
              className={`truncate text-base font-bold sm:text-2xl ${
                metrics.netProfit >= 0 ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {formatINR(metrics.netProfit)}
            </div>
            <p className="mt-1 truncate text-[11px] text-slate-500 sm:text-xs">
              Collected − expenses
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3.5 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-xs">
              Receivables
            </CardTitle>
            <IndianRupee className="size-4 shrink-0 text-amber-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
            <div className="truncate text-base font-bold text-amber-700 sm:text-2xl">
              {formatINR(metrics.totalReceivables)}
            </div>
            <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-slate-500 sm:text-xs">
              <Clock className="size-3 shrink-0 text-amber-500" />
              {metrics.pendingDeliveries} pending
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-4">
            <CardTitle className="text-base">6-Month Income vs Expenses</CardTitle>
            <CardDescription>
              Cash collected from load bookings vs fleet operating costs
            </CardDescription>
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="h-56 w-full sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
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
                  <Bar dataKey="income" name="Collected" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#f97316" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Expense Breakdown</CardTitle>
              <CardDescription>By operating category</CardDescription>
            </div>
            {canAccessExpenses && (
              <Link to="/expenses" className="text-xs font-medium text-amber-700 hover:underline">
                View all
              </Link>
            )}
          </CardHeader>
          <CardContent className="space-y-3.5">
            {expenseBreakdown.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No expenses logged yet.</p>
            ) : (
              expenseBreakdown.map((item) => {
                const pct =
                  metrics.totalExpenses > 0
                    ? Math.round((item.value / metrics.totalExpenses) * 100)
                    : 0;
                return (
                  <div key={item.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {formatExpenseType(item.name as ExpenseType)}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {formatINR(item.value)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-amber-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Bookings & Recent Expenses */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Recent Load Bookings</CardTitle>
              <CardDescription>Latest dispatches and collection status</CardDescription>
            </div>
            {canAccessBookings && (
              <Button variant="ghost" size="sm" asChild>
                <Link to="/bookings">
                  All Bookings
                  <ArrowUpRight className="ml-1 size-4" />
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {recentBookings.length === 0 ? (
              <p className="rounded-lg border border-dashed py-8 text-center text-xs text-slate-500">
                No load bookings yet. Create your first booking above.
              </p>
            ) : (
              recentBookings.map((booking) => {
                const customer = customerMap.get(booking.customerId);
                const remaining = getRemainingAmount(booking);
                const payStatus = getPaymentStatus(booking);
                return (
                  <div
                    key={booking.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {canAccessCustomers ? (
                          <Link
                            to="/customers/$customerId"
                            params={{ customerId: booking.customerId }}
                            className="text-sm font-semibold text-slate-900 hover:underline"
                          >
                            {customer?.name ?? "Customer"}
                          </Link>
                        ) : (
                          <span className="text-sm font-semibold text-slate-900">
                            {customer?.name ?? "Customer"}
                          </span>
                        )}
                        <DeliveryStatusBadge status={booking.deliveryStatus} />
                        <PaymentStatusBadge status={payStatus} />
                      </div>
                      <p className="text-xs text-slate-500">
                        {formatDate(booking.bookingDate)} • {booking.material} ({booking.loads}{" "}
                        loads) • {formatINR(booking.totalAmount)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {booking.deliveryStatus === "PENDING" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => {
                            completeDelivery(booking.id);
                            toast.success("Delivery marked completed");
                          }}
                        >
                          <CheckCircle2 className="mr-1 size-3.5 text-emerald-600" />
                          Delivered
                        </Button>
                      )}
                      {remaining > 0 && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-8 text-xs"
                          onClick={() => setPayBooking(booking)}
                        >
                          Pay {formatINR(remaining)}
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        aria-label="Booking receipt"
                        title="View Receipt"
                        onClick={() => {
                          const receipt = issueBookingReceipt(booking.id);
                          setReceiptPayload({
                            kind: "booking",
                            booking,
                            customer,
                            settings: data.settings,
                            receipt,
                          });
                        }}
                      >
                        <ReceiptText className="size-3.5 text-amber-600" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Recent Expenses</CardTitle>
              <CardDescription>Diesel, repairs & driver salaries</CardDescription>
            </div>
            {canAccessExpenses && (
              <Button variant="ghost" size="sm" asChild>
                <Link to="/expenses">
                  All Expenses
                  <ArrowUpRight className="ml-1 size-4" />
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {recentExpenses.length === 0 ? (
              <p className="rounded-lg border border-dashed py-8 text-center text-xs text-slate-500">
                No expenses recorded yet.
              </p>
            ) : (
              recentExpenses.map((expense) => (
                <div
                  key={expense.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                >
                  <div className="min-w-0 space-y-1 pr-3">
                    <div className="flex items-center gap-2">
                      <ExpenseTypeBadge type={expense.type} />
                      <span className="text-xs text-slate-500">{formatDate(expense.date)}</span>
                    </div>
                    <p className="truncate text-sm text-slate-700">{expense.description}</p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-rose-700">
                    -{formatINR(expense.amount)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <BookingFormDialog open={bookingModalOpen} onOpenChange={setBookingModalOpen} />
      <BulkPaymentDialog open={bulkModalOpen} onOpenChange={setBulkModalOpen} />
      <AddPaymentDialog
        open={Boolean(payBooking)}
        onOpenChange={(open) => {
          if (!open) setPayBooking(null);
        }}
        booking={payBooking}
        onPaymentRecorded={(payment, updatedBooking) => {
          setReceiptPayload({
            kind: "payment",
            payment,
            booking: updatedBooking,
            customer: customerMap.get(updatedBooking.customerId),
            settings: data.settings,
          });
        }}
      />
      <ReceiptDialog
        open={Boolean(resolvedReceiptPayload)}
        onOpenChange={(open) => {
          if (!open) setReceiptPayload(null);
        }}
        payload={resolvedReceiptPayload}
      />
    </div>
  );
}
