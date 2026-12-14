import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Printer } from "lucide-react";
import { toast } from "sonner";

import {
  DeliveryStatusBadge,
  ExpenseTypeBadge,
  PaymentStatusBadge,
} from "@/components/tractor/status-badges";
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
import { downloadCsv } from "@/lib/tractor/csv";
import { useDemoStore } from "@/lib/tractor/demo-store";
import {
  getMonthlyReport,
  getPaidAmount,
  getPaymentStatus,
  getRemainingAmount,
} from "@/lib/tractor/finance";
import { formatDate, formatINR, monthLabel, todayISO } from "@/lib/tractor/format";

export const Route = createFileRoute("/_app/reports")({
  head: () => ({
    meta: [{ title: "Monthly Reports — Tractor Management" }],
  }),
  component: ReportsPage,
});

function ReportsPage() {
  const { data } = useDemoStore();
  const [selectedMonth, setSelectedMonth] = useState(() => todayISO().slice(0, 7));

  const report = useMemo(() => getMonthlyReport(data, selectedMonth), [data, selectedMonth]);

  const customerMap = useMemo(
    () => new Map(data.customers.map((c) => [c.id, c])),
    [data.customers],
  );

  const monthBookings = useMemo(
    () =>
      data.bookings
        .filter((b) => b.bookingDate.slice(0, 7) === selectedMonth)
        .sort((a, b) => a.bookingDate.localeCompare(b.bookingDate)),
    [data.bookings, selectedMonth],
  );

  const monthExpenses = useMemo(
    () =>
      data.expenses
        .filter((e) => e.date.slice(0, 7) === selectedMonth)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [data.expenses, selectedMonth],
  );

  const handleExportCsv = () => {
    downloadCsv(`tractor-report-${selectedMonth}.csv`, [
      ["Business", data.settings.businessName],
      ["Month", monthLabel(selectedMonth)],
      ["Delivered Loads", report.deliveredLoads],
      ["Billed", report.billed],
      ["Collected", report.collected],
      ["Expenses", report.expenses],
      ["Net Profit", report.netProfit],
      ["Outstanding", report.outstanding],
      [],
      ["BOOKINGS"],
      [
        "Date",
        "Customer",
        "Material",
        "Loads",
        "Total Amount",
        "Paid",
        "Remaining",
        "Delivery Status",
        "Payment Status",
      ],
      ...monthBookings.map((b) => [
        b.bookingDate,
        customerMap.get(b.customerId)?.name ?? "Unknown",
        b.material,
        b.loads,
        b.totalAmount,
        getPaidAmount(b),
        getRemainingAmount(b),
        b.deliveryStatus,
        getPaymentStatus(b),
      ]),
      [],
      ["EXPENSES"],
      ["Date", "Type", "Description", "Amount"],
      ...monthExpenses.map((e) => [e.date, e.type, e.description, e.amount]),
    ]);
    toast.success(`Exported report for ${monthLabel(selectedMonth)}`);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Monthly Statement — {monthLabel(selectedMonth)}
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            {data.settings.businessName} • Print-ready ledger & CSV export
          </p>
        </div>
        <div className="no-print flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <Label htmlFor="report-month" className="text-xs">
              Report Month
            </Label>
            <Input
              id="report-month"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value || todayISO().slice(0, 7))}
              className="w-full sm:w-44"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button variant="outline" className="w-full sm:w-auto" onClick={handleExportCsv}>
              <Download className="mr-1.5 size-4" />
              CSV
            </Button>
            <Button className="w-full sm:w-auto" onClick={() => window.print()}>
              <Printer className="mr-1.5 size-4" />
              Print
            </Button>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6">
        <Card>
          <CardHeader className="p-3 pb-1 sm:p-4 sm:pb-1">
            <CardTitle className="text-[11px] uppercase text-slate-500">Delivered Loads</CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 text-lg font-bold sm:p-4 sm:pt-0 sm:text-xl">
            {report.deliveredLoads}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="p-3 pb-1 sm:p-4 sm:pb-1">
            <CardTitle className="text-[11px] uppercase text-slate-500">Billed</CardTitle>
          </CardHeader>
          <CardContent className="truncate p-3 pt-0 text-lg font-bold sm:p-4 sm:pt-0 sm:text-xl">
            {formatINR(report.billed)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="p-3 pb-1 sm:p-4 sm:pb-1">
            <CardTitle className="text-[11px] uppercase text-slate-500">Collected</CardTitle>
          </CardHeader>
          <CardContent className="truncate p-3 pt-0 text-lg font-bold text-emerald-700 sm:p-4 sm:pt-0 sm:text-xl">
            {formatINR(report.collected)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="p-3 pb-1 sm:p-4 sm:pb-1">
            <CardTitle className="text-[11px] uppercase text-slate-500">Expenses</CardTitle>
          </CardHeader>
          <CardContent className="truncate p-3 pt-0 text-lg font-bold text-rose-700 sm:p-4 sm:pt-0 sm:text-xl">
            {formatINR(report.expenses)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="p-3 pb-1 sm:p-4 sm:pb-1">
            <CardTitle className="text-[11px] uppercase text-slate-500">Net Profit</CardTitle>
          </CardHeader>
          <CardContent
            className={`truncate p-3 pt-0 text-lg font-bold sm:p-4 sm:pt-0 sm:text-xl ${
              report.netProfit >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {formatINR(report.netProfit)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="p-3 pb-1 sm:p-4 sm:pb-1">
            <CardTitle className="text-[11px] uppercase text-slate-500">Outstanding</CardTitle>
          </CardHeader>
          <CardContent className="truncate p-3 pt-0 text-lg font-bold text-amber-700 sm:p-4 sm:pt-0 sm:text-xl">
            {formatINR(report.outstanding)}
          </CardContent>
        </Card>
      </div>

      {/* Bookings in Month */}
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base">Bookings in {monthLabel(selectedMonth)}</CardTitle>
          <CardDescription>{monthBookings.length} load bookings recorded</CardDescription>
        </CardHeader>
        <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
          {monthBookings.length === 0 ? (
            <p className="rounded-lg border border-dashed py-8 text-center text-sm text-slate-500">
              No bookings in {monthLabel(selectedMonth)}.
            </p>
          ) : (
            <>
              <div className="space-y-2.5 sm:hidden print:hidden">
                {monthBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="space-y-1.5 rounded-lg border border-slate-200 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">
                          {customerMap.get(booking.customerId)?.name ?? "Unknown"}
                        </p>
                        <p className="text-slate-500">
                          {formatDate(booking.bookingDate)} • {booking.material} ({booking.loads}{" "}
                          loads)
                        </p>
                      </div>
                      <div className="flex flex-wrap justify-end gap-1">
                        <DeliveryStatusBadge status={booking.deliveryStatus} />
                        <PaymentStatusBadge status={getPaymentStatus(booking)} />
                      </div>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span>Billed: {formatINR(booking.totalAmount)}</span>
                      <span className="text-emerald-700">
                        Paid: {formatINR(getPaidAmount(booking))}
                      </span>
                      <span className="font-semibold text-rose-700">
                        Due: {formatINR(getRemainingAmount(booking))}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto sm:block print:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Material</TableHead>
                      <TableHead className="text-right">Loads</TableHead>
                      <TableHead className="text-right">Billed</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                      <TableHead className="text-right">Due</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {monthBookings.map((booking) => (
                      <TableRow key={booking.id}>
                        <TableCell>{formatDate(booking.bookingDate)}</TableCell>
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
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Expenses in Month */}
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base">Expenses in {monthLabel(selectedMonth)}</CardTitle>
          <CardDescription>{monthExpenses.length} expense entries</CardDescription>
        </CardHeader>
        <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
          {monthExpenses.length === 0 ? (
            <p className="rounded-lg border border-dashed py-8 text-center text-sm text-slate-500">
              No expenses recorded in {monthLabel(selectedMonth)}.
            </p>
          ) : (
            <>
              <div className="space-y-2.5 sm:hidden print:hidden">
                {monthExpenses.map((expense) => (
                  <div
                    key={expense.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <ExpenseTypeBadge type={expense.type} />
                        <span className="text-slate-500">{formatDate(expense.date)}</span>
                      </div>
                      <p className="truncate text-sm text-slate-700">{expense.description}</p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-rose-700">
                      {formatINR(expense.amount)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto sm:block print:block">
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
                    {monthExpenses.map((expense) => (
                      <TableRow key={expense.id}>
                        <TableCell>{formatDate(expense.date)}</TableCell>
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
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
