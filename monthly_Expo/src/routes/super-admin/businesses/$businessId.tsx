import { useMemo, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Download,
  Mail,
  MapPin,
  PauseCircle,
  Phone,
  Printer,
  ReceiptText,
  User,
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

import { ReceiptDialog, type ReceiptPayload } from "@/components/tractor/receipt-dialog";
import {
  BusinessStatusBadge,
  DeliveryStatusBadge,
  ExpenseTypeBadge,
  PaymentModeBadge,
  PaymentStatusBadge,
} from "@/components/tractor/status-badges";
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { downloadCsv } from "@/lib/tractor/csv";
import { useDemoStore } from "@/lib/tractor/demo-store";
import {
  getBusinessPaymentEntries,
  getBusinessSummary,
  getCustomerTotals,
  getMonthlyReport,
  getMonthlySeries,
  getPaidAmount,
  getPaymentStatus,
  getRemainingAmount,
} from "@/lib/tractor/finance";
import { formatDate, formatINR, monthLabel, todayISO } from "@/lib/tractor/format";

type BusinessTab = "overview" | "customers" | "bookings" | "payments" | "expenses" | "reports";

const VALID_TABS: BusinessTab[] = [
  "overview",
  "customers",
  "bookings",
  "payments",
  "expenses",
  "reports",
];

export const Route = createFileRoute("/super-admin/businesses/$businessId")({
  validateSearch: (search: Record<string, unknown>): { tab?: BusinessTab } => {
    const raw = typeof search["tab"] === "string" ? search["tab"] : undefined;
    if (raw && VALID_TABS.includes(raw as BusinessTab)) {
      return { tab: raw as BusinessTab };
    }
    return {};
  },
  head: () => ({
    meta: [{ title: "Business Overview — Super Admin" }],
  }),
  component: SuperAdminBusinessOverviewPage,
});

function SuperAdminBusinessOverviewPage() {
  const { businessId } = Route.useParams();
  const { tab = "overview" } = Route.useSearch();
  const navigate = useNavigate();
  const { businesses, setBusinessStatus, ready } = useDemoStore();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reportMonth, setReportMonth] = useState(() => todayISO().slice(0, 7));
  const [receiptPayload, setReceiptPayload] = useState<ReceiptPayload | null>(null);

  const business = businesses.find((b) => b.id === businessId);

  const summary = useMemo(() => (business ? getBusinessSummary(business.data) : null), [business]);
  const monthlySeries = useMemo(
    () => (business ? getMonthlySeries(business.data, 6) : []),
    [business],
  );
  const paymentEntries = useMemo(
    () => (business ? getBusinessPaymentEntries(business.data) : []),
    [business],
  );
  const monthReport = useMemo(
    () => (business ? getMonthlyReport(business.data, reportMonth) : null),
    [business, reportMonth],
  );

  if (!ready) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-slate-500">
          Loading business details...
        </CardContent>
      </Card>
    );
  }

  if (!business || !summary || !monthReport) {
    return (
      <Card>
        <CardContent className="space-y-3 py-12 text-center">
          <p className="text-base font-semibold">Business not found</p>
          <Button asChild variant="outline">
            <Link to="/super-admin/businesses">Back to Businesses</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { data } = business;
  const customerMap = new Map(data.customers.map((c) => [c.id, c]));
  const isActive = business.status === "ACTIVE";

  const handleTabChange = (nextTab: string) => {
    void navigate({
      to: "/super-admin/businesses/$businessId",
      params: { businessId: business.id },
      search: { tab: nextTab as BusinessTab },
      replace: true,
    });
  };

  const handleToggleStatus = () => {
    const nextStatus = isActive ? "INACTIVE" : "ACTIVE";
    setBusinessStatus(business.id, nextStatus);
    toast.success(
      `${data.settings.businessName} ${nextStatus === "ACTIVE" ? "activated" : "deactivated"}`,
    );
    setConfirmOpen(false);
  };

  const handleExportCsv = () => {
    const monthBookings = data.bookings.filter((b) => b.bookingDate.slice(0, 7) === reportMonth);
    const monthExpenses = data.expenses.filter((e) => e.date.slice(0, 7) === reportMonth);
    downloadCsv(`${business.id}-${reportMonth}.csv`, [
      ["Business", data.settings.businessName],
      ["Status", business.status],
      ["Month", monthLabel(reportMonth)],
      ["Delivered Loads", monthReport.deliveredLoads],
      ["Billed", monthReport.billed],
      ["Collected", monthReport.collected],
      ["Expenses", monthReport.expenses],
      ["Net Profit", monthReport.netProfit],
      ["Outstanding", monthReport.outstanding],
      [],
      ["BOOKINGS"],
      ["Date", "Customer", "Material", "Loads", "Total", "Paid", "Remaining"],
      ...monthBookings.map((b) => [
        b.bookingDate,
        customerMap.get(b.customerId)?.name ?? "Unknown",
        b.material,
        b.loads,
        b.totalAmount,
        getPaidAmount(b),
        getRemainingAmount(b),
      ]),
      [],
      ["EXPENSES"],
      ["Date", "Category", "Description", "Amount"],
      ...monthExpenses.map((e) => [e.date, e.type, e.description, e.amount]),
    ]);
    toast.success(`Exported ${data.settings.businessName} report`);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            to="/super-admin/businesses"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="size-3.5" />
            Back to Businesses
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {data.settings.businessName}
            </h1>
            <BusinessStatusBadge status={business.status} />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <User className="size-3.5" />
              {data.settings.ownerName}
            </span>
            <span className="inline-flex items-center gap-1">
              <Phone className="size-3.5" />
              {data.settings.mobile}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-3.5" />
              Registered {formatDate(business.registeredAt)}
            </span>
          </div>
        </div>

        <Button
          variant={isActive ? "outline" : "default"}
          className={
            isActive
              ? "border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
              : "bg-emerald-600 hover:bg-emerald-700"
          }
          onClick={() => setConfirmOpen(true)}
        >
          {isActive ? (
            <>
              <PauseCircle className="mr-1.5 size-4" />
              Deactivate Business
            </>
          ) : (
            <>
              <CheckCircle2 className="mr-1.5 size-4" />
              Activate Business
            </>
          )}
        </Button>
      </div>

      {/* Business Metrics Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-5">
        <Card>
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-[11px] uppercase text-slate-500">Customers</CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 text-lg font-bold">{summary.customerCount}</CardContent>
        </Card>
        <Card>
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-[11px] uppercase text-slate-500">Bookings</CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <p className="text-lg font-bold">{summary.bookingCount}</p>
            <p className="text-[11px] text-slate-500">
              {summary.completedDeliveries} done • {summary.pendingDeliveries} pending
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-[11px] uppercase text-slate-500">Total Billed</CardTitle>
          </CardHeader>
          <CardContent className="truncate p-3 pt-0 text-lg font-bold">
            {formatINR(summary.totalBilled)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-[11px] uppercase text-slate-500">Total Collected</CardTitle>
          </CardHeader>
          <CardContent className="truncate p-3 pt-0 text-lg font-bold text-emerald-700">
            {formatINR(summary.totalCollected)}
          </CardContent>
        </Card>
        <Card className="col-span-2 sm:col-span-4 xl:col-span-1">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-[11px] uppercase text-slate-500">
              Expenses / Net / Due
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 text-xs">
            <p className="font-semibold text-rose-700">Exp: {formatINR(summary.totalExpenses)}</p>
            <p className="font-semibold text-indigo-700">Net: {formatINR(summary.netProfit)}</p>
            <p className="font-semibold text-amber-700">
              Due: {formatINR(summary.outstandingReceivables)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 6 Inspection Tabs */}
      <Tabs value={tab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 bg-slate-200/70 p-1">
          <TabsTrigger value="overview" className="text-xs sm:text-sm">
            Overview
          </TabsTrigger>
          <TabsTrigger value="customers" className="text-xs sm:text-sm">
            Customers ({data.customers.length})
          </TabsTrigger>
          <TabsTrigger value="bookings" className="text-xs sm:text-sm">
            Bookings ({data.bookings.length})
          </TabsTrigger>
          <TabsTrigger value="payments" className="text-xs sm:text-sm">
            Payments ({paymentEntries.length})
          </TabsTrigger>
          <TabsTrigger value="expenses" className="text-xs sm:text-sm">
            Vehicle Expenses ({data.expenses.length})
          </TabsTrigger>
          <TabsTrigger value="reports" className="text-xs sm:text-sm">
            Financial Reports
          </TabsTrigger>
        </TabsList>

        {/* 1. Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="text-base">Business Profile & Owner Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-start justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Business Name</span>
                  <span className="text-right font-semibold">{data.settings.businessName}</span>
                </div>
                <div className="flex items-start justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Owner Name</span>
                  <span className="font-medium">{data.settings.ownerName}</span>
                </div>
                <div className="flex items-start justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Mobile</span>
                  <span className="font-mono">{data.settings.mobile}</span>
                </div>
                <div className="flex items-start justify-between border-b border-slate-100 pb-2">
                  <span className="flex items-center gap-1 text-slate-500">
                    <Mail className="size-3.5" />
                    Email
                  </span>
                  <span className="text-right">{data.settings.email || "—"}</span>
                </div>
                <div className="flex items-start justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Registered On</span>
                  <span>{formatDate(business.registeredAt)}</span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="flex shrink-0 items-center gap-1 text-slate-500">
                    <MapPin className="size-3.5" />
                    Address
                  </span>
                  <span className="text-right text-xs text-slate-700">
                    {data.settings.address || "—"}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle className="text-base">6-Month Income vs Expenses</CardTitle>
                <CardDescription>
                  Cash collected vs operating costs for this business
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={monthlySeries}
                      margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`}
                      />
                      <Tooltip formatter={(value) => formatINR(Number(value ?? 0))} />
                      <Legend />
                      <Bar dataKey="income" name="Collected" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                      <Bar
                        dataKey="expenses"
                        name="Expenses"
                        fill="#f97316"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* 2. Customers Tab */}
        <TabsContent value="customers">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Business Customers</CardTitle>
              <CardDescription>
                Live customer directory belonging to {data.settings.businessName}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.customers.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No customers registered.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Mobile</TableHead>
                        <TableHead>Village</TableHead>
                        <TableHead className="text-right">Bookings</TableHead>
                        <TableHead className="text-right">Billed</TableHead>
                        <TableHead className="text-right">Paid</TableHead>
                        <TableHead className="text-right">Outstanding</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.customers.map((customer) => {
                        const custBookings = data.bookings.filter(
                          (b) => b.customerId === customer.id,
                        );
                        const totals = getCustomerTotals(custBookings);
                        return (
                          <TableRow key={customer.id}>
                            <TableCell className="font-semibold">{customer.name}</TableCell>
                            <TableCell className="font-mono text-xs">{customer.mobile}</TableCell>
                            <TableCell>{customer.village}</TableCell>
                            <TableCell className="text-right">{custBookings.length}</TableCell>
                            <TableCell className="text-right">{formatINR(totals.total)}</TableCell>
                            <TableCell className="text-right text-emerald-700">
                              {formatINR(totals.paid)}
                            </TableCell>
                            <TableCell
                              className={`text-right font-semibold ${
                                totals.remaining > 0 ? "text-rose-700" : "text-emerald-700"
                              }`}
                            >
                              {formatINR(totals.remaining)}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. Bookings Tab */}
        <TabsContent value="bookings">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Load Bookings</CardTitle>
              <CardDescription>
                All bookings recorded under {data.settings.businessName}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.bookings.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No bookings recorded.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Material</TableHead>
                        <TableHead className="text-right">Loads</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">Paid</TableHead>
                        <TableHead className="text-right">Remaining</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Receipt</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[...data.bookings]
                        .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate))
                        .map((booking) => (
                          <TableRow key={booking.id}>
                            <TableCell className="whitespace-nowrap">
                              {formatDate(booking.bookingDate)}
                            </TableCell>
                            <TableCell className="font-medium">
                              {customerMap.get(booking.customerId)?.name ?? "Unknown"}
                            </TableCell>
                            <TableCell>{booking.material}</TableCell>
                            <TableCell className="text-right">{booking.loads}</TableCell>
                            <TableCell className="text-right">
                              {formatINR(booking.totalAmount)}
                            </TableCell>
                            <TableCell className="text-right text-emerald-700">
                              {formatINR(getPaidAmount(booking))}
                            </TableCell>
                            <TableCell className="text-right text-rose-700">
                              {formatINR(getRemainingAmount(booking))}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                <DeliveryStatusBadge status={booking.deliveryStatus} />
                                <PaymentStatusBadge status={getPaymentStatus(booking)} />
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs"
                                onClick={() => {
                                  const matchingReceipt = (data.transactionReceipts ?? []).find(
                                    (r) =>
                                      r.bookingId === booking.id &&
                                      r.receiptStatus === "FINALIZED",
                                  );
                                  setReceiptPayload({
                                    kind: "booking",
                                    booking,
                                    customer: customerMap.get(booking.customerId),
                                    settings: data.settings,
                                    ...(matchingReceipt ? { receipt: matchingReceipt } : {}),
                                  });
                                }}
                              >
                                <ReceiptText className="mr-1 size-3.5 text-amber-600" />
                                Receipt
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 4. Payments Tab */}
        <TabsContent value="payments">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payment Transactions</CardTitle>
              <CardDescription>Direct booking payments & bulk allocations</CardDescription>
            </CardHeader>
            <CardContent>
              {paymentEntries.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No payments recorded.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Material</TableHead>
                        <TableHead>Mode</TableHead>
                        <TableHead>Source</TableHead>
                        <TableHead>Notes</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Receipt</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paymentEntries.map(
                        ({ payment, bookingId, customerId, customerName, material }) => {
                          const targetBooking = data.bookings.find((b) => b.id === bookingId);
                          return (
                            <TableRow key={payment.id}>
                              <TableCell className="whitespace-nowrap">
                                {formatDate(payment.date)}
                              </TableCell>
                              <TableCell className="font-medium">{customerName}</TableCell>
                              <TableCell>{material}</TableCell>
                              <TableCell>
                                <PaymentModeBadge mode={payment.mode} />
                              </TableCell>
                              <TableCell>
                                <Badge variant="secondary" className="text-[10px]">
                                  {payment.source === "bulk" ? "Bulk" : "Direct"}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs text-slate-600">
                                {payment.notes || "—"}
                              </TableCell>
                              <TableCell className="text-right font-semibold text-emerald-700">
                                {formatINR(payment.amount)}
                              </TableCell>
                              <TableCell className="text-right">
                                {targetBooking && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 text-xs"
                                    onClick={() => {
                                      const matchingReceipt = (data.transactionReceipts ?? []).find(
                                        (r) =>
                                          r.paymentId === payment.id ||
                                          (payment.transactionId
                                            ? r.transactionId === payment.transactionId
                                            : false),
                                      );
                                      setReceiptPayload({
                                        kind: "payment",
                                        payment,
                                        booking: targetBooking,
                                        customer: customerMap.get(customerId),
                                        settings: data.settings,
                                        ...(matchingReceipt ? { receipt: matchingReceipt } : {}),
                                      });
                                    }}
                                  >
                                    <ReceiptText className="mr-1 size-3.5 text-amber-600" />
                                    Receipt
                                  </Button>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        },
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 5. Vehicle Expenses Tab */}
        <TabsContent value="expenses">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Vehicle Expenses</CardTitle>
              <CardDescription>
                Operating expenses recorded by {data.settings.businessName}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.expenses.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No expenses logged.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[...data.expenses]
                        .sort((a, b) => b.date.localeCompare(a.date))
                        .map((expense) => (
                          <TableRow key={expense.id}>
                            <TableCell className="whitespace-nowrap">
                              {formatDate(expense.date)}
                            </TableCell>
                            <TableCell>
                              <ExpenseTypeBadge type={expense.type} />
                            </TableCell>
                            <TableCell>{expense.description}</TableCell>
                            <TableCell className="text-right font-semibold text-rose-700">
                              {formatINR(expense.amount)}
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 6. Financial Reports Tab */}
        <TabsContent value="reports" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <CardTitle className="text-base">
                  Monthly Financial Statement — {monthLabel(reportMonth)}
                </CardTitle>
                <CardDescription>
                  Audit-ready monthly statement for {data.settings.businessName}
                </CardDescription>
              </div>
              <div className="no-print flex flex-wrap items-end gap-2">
                <div className="space-y-1">
                  <Label htmlFor="biz-report-month" className="text-xs">
                    Month
                  </Label>
                  <Input
                    id="biz-report-month"
                    type="month"
                    value={reportMonth}
                    onChange={(e) => setReportMonth(e.target.value)}
                    className="w-40"
                  />
                </div>
                <Button variant="outline" size="sm" onClick={handleExportCsv}>
                  <Download className="mr-1.5 size-4" />
                  Export CSV
                </Button>
                <Button size="sm" onClick={() => window.print()}>
                  <Printer className="mr-1.5 size-4" />
                  Print PDF
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-lg border p-3">
                  <p className="text-[11px] uppercase text-slate-500">Delivered Loads</p>
                  <p className="text-lg font-bold">{monthReport.deliveredLoads}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-[11px] uppercase text-slate-500">Billed</p>
                  <p className="text-lg font-bold">{formatINR(monthReport.billed)}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-[11px] uppercase text-slate-500">Collected</p>
                  <p className="text-lg font-bold text-emerald-700">
                    {formatINR(monthReport.collected)}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-[11px] uppercase text-slate-500">Expenses</p>
                  <p className="text-lg font-bold text-rose-700">
                    {formatINR(monthReport.expenses)}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-[11px] uppercase text-slate-500">Net Profit</p>
                  <p
                    className={`text-lg font-bold ${
                      monthReport.netProfit >= 0 ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {formatINR(monthReport.netProfit)}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-[11px] uppercase text-slate-500">Outstanding</p>
                  <p className="text-lg font-bold text-amber-700">
                    {formatINR(monthReport.outstanding)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ReceiptDialog
        open={Boolean(receiptPayload)}
        onOpenChange={(open) => {
          if (!open) setReceiptPayload(null);
        }}
        payload={receiptPayload}
      />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isActive ? "Deactivate business account?" : "Activate business account?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isActive
                ? `Deactivating ${data.settings.businessName} blocks owner access while keeping all business records intact.`
                : `Re-enables owner login and operations for ${data.settings.businessName}.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={
                isActive ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"
              }
              onClick={handleToggleStatus}
            >
              {isActive ? "Deactivate" : "Activate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
