import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  History,
  Layers,
  MapPin,
  Phone,
  Plus,
  ReceiptText,
} from "lucide-react";
import { toast } from "sonner";

import {
  AddPaymentDialog,
  BookingFormDialog,
  BulkPaymentDialog,
  PaymentHistoryDialog,
} from "@/components/tractor/booking-modals";
import {
  attachReceiptToPayload,
  ReceiptDialog,
  type ReceiptPayload,
} from "@/components/tractor/receipt-dialog";
import {
  DeliveryStatusBadge,
  PaymentModeBadge,
  PaymentStatusBadge,
} from "@/components/tractor/status-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  getCustomerTotals,
  getPaidAmount,
  getPaymentStatus,
  getRemainingAmount,
} from "@/lib/tractor/finance";
import { formatDate, formatINR } from "@/lib/tractor/format";
import type { Booking } from "@/lib/tractor/types";

export const Route = createFileRoute("/_app/customers/$customerId")({
  head: () => ({
    meta: [{ title: "Customer Ledger — Tractor Management" }],
  }),
  component: CustomerLedgerPage,
});

function CustomerLedgerPage() {
  const { customerId } = Route.useParams();
  const { data, completeDelivery, issueBookingReceipt, receipts } = useDemoStore();
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [payBooking, setPayBooking] = useState<Booking | null>(null);
  const [historyBooking, setHistoryBooking] = useState<Booking | null>(null);
  const [receiptPayload, setReceiptPayload] = useState<ReceiptPayload | null>(null);
  const resolvedReceiptPayload = useMemo(
    () => attachReceiptToPayload(receiptPayload, receipts),
    [receiptPayload, receipts],
  );

  const customer = data.customers.find((c) => c.id === customerId);

  const bookings = useMemo(
    () =>
      data.bookings
        .filter((b) => b.customerId === customerId)
        .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate)),
    [customerId, data.bookings],
  );

  const bulkPayments = useMemo(
    () =>
      data.bulkPayments
        .filter((bp) => bp.customerId === customerId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [customerId, data.bulkPayments],
  );

  const dueBookingsCount = useMemo(
    () => bookings.filter((b) => getRemainingAmount(b) > 0).length,
    [bookings],
  );
  const totals = useMemo(() => getCustomerTotals(bookings), [bookings]);

  if (!customer) {
    return (
      <Card>
        <CardContent className="space-y-3 py-12 text-center">
          <p className="text-base font-semibold text-slate-900">Customer not found</p>
          <Button asChild variant="outline">
            <Link to="/customers">Back to Customers</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            to="/customers"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="size-3.5" />
            All Customers
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {customer.name}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Phone className="size-3.5" />
              {customer.mobile}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" />
              {customer.village}
            </span>
            <span>Customer since {formatDate(customer.createdAt)}</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => {
              downloadCsv(`customer-ledger-${customer.id}.csv`, [
                ["Customer", customer.name],
                ["Mobile", customer.mobile],
                ["Village", customer.village],
                ["Total Billed", totals.total],
                ["Total Paid", totals.paid],
                ["Remaining Balance", totals.remaining],
                [],
                ["BOOKINGS"],
                [
                  "Booking ID",
                  "Date",
                  "Material",
                  "Loads",
                  "Total Amount",
                  "Paid",
                  "Remaining",
                  "Delivery Status",
                  "Payment Status",
                ],
                ...bookings.map((b) => [
                  b.id,
                  b.bookingDate,
                  b.material,
                  b.loads,
                  b.totalAmount,
                  getPaidAmount(b),
                  getRemainingAmount(b),
                  b.deliveryStatus,
                  getPaymentStatus(b),
                ]),
                [],
                ["BULK SETTLEMENTS"],
                ["Bulk Payment ID", "Date", "Amount", "Mode", "Notes", "Allocations"],
                ...bulkPayments.map((bp) => [
                  bp.id,
                  bp.date,
                  bp.amount,
                  bp.mode,
                  bp.notes,
                  bp.allocations.map((a) => `${a.bookingId}:${a.amount}`).join(" | "),
                ]),
              ]);
              toast.success(`Exported ledger for ${customer.name}`);
            }}
          >
            <Download className="mr-1.5 size-4" />
            Export CSV
          </Button>
          {dueBookingsCount >= 2 && totals.remaining > 0 && (
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() => setBulkOpen(true)}
            >
              <Layers className="mr-1.5 size-4 text-amber-600" />
              Bulk Pay
            </Button>
          )}
          <Button
            className={`w-full sm:w-auto ${dueBookingsCount < 2 || totals.remaining <= 0 ? "col-span-2" : ""}`}
            onClick={() => setBookingOpen(true)}
          >
            <Plus className="mr-1.5 size-4" />
            New Booking
          </Button>
        </div>
      </div>

      {/* Ledger Summary */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <Card>
          <CardHeader className="p-3 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-[10px] font-medium uppercase text-slate-500 sm:text-xs">
              Billed
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <p className="truncate text-sm font-bold sm:text-2xl">{formatINR(totals.total)}</p>
            <p className="text-[11px] text-slate-500 sm:text-xs">{bookings.length} bookings</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="p-3 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-[10px] font-medium uppercase text-slate-500 sm:text-xs">
              Paid
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <p className="truncate text-sm font-bold text-emerald-700 sm:text-2xl">
              {formatINR(totals.paid)}
            </p>
            <p className="hidden text-xs text-slate-500 sm:block">Direct + bulk</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="p-3 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-[10px] font-medium uppercase text-slate-500 sm:text-xs">
              Due
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <p
              className={`truncate text-sm font-bold sm:text-2xl ${
                totals.remaining > 0 ? "text-rose-700" : "text-slate-600"
              }`}
            >
              {formatINR(totals.remaining)}
            </p>
            <p className="hidden text-xs text-slate-500 sm:block">
              {totals.remaining > 0 ? "Open balance" : "All settled"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Bookings Ledger */}
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base">Load Bookings Ledger</CardTitle>
          <CardDescription>Individual dispatches and payment settlement status</CardDescription>
        </CardHeader>
        <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
          {bookings.length === 0 ? (
            <p className="rounded-lg border border-dashed py-10 text-center text-sm text-slate-500">
              No bookings recorded for {customer.name} yet.
            </p>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="space-y-3 md:hidden">
                {bookings.map((booking) => {
                  const paid = getPaidAmount(booking);
                  const remaining = getRemainingAmount(booking);
                  return (
                    <div
                      key={booking.id}
                      className="space-y-2.5 rounded-lg border border-slate-200 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold">{booking.material}</p>
                          <p className="text-xs text-slate-500">
                            {formatDate(booking.bookingDate)} • {booking.loads} loads
                          </p>
                        </div>
                        <div className="flex flex-wrap justify-end gap-1">
                          <DeliveryStatusBadge status={booking.deliveryStatus} />
                          <PaymentStatusBadge status={getPaymentStatus(booking)} />
                        </div>
                      </div>
                      {booking.remarks && (
                        <p className="text-xs text-slate-600">{booking.remarks}</p>
                      )}
                      <div className="grid grid-cols-3 gap-2 rounded-md bg-slate-50 p-2 text-xs">
                        <div>
                          <p className="text-slate-500">Total</p>
                          <p className="font-semibold">{formatINR(booking.totalAmount)}</p>
                        </div>
                        <div>
                          <p className="text-slate-500">Paid</p>
                          <p className="font-semibold text-emerald-700">{formatINR(paid)}</p>
                        </div>
                        <div>
                          <p className="text-slate-500">Due</p>
                          <p className="font-semibold text-rose-700">{formatINR(remaining)}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap justify-end gap-1.5 pt-1">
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
                            Deliver
                          </Button>
                        )}
                        {remaining > 0 && (
                          <Button
                            size="sm"
                            className="h-8 text-xs"
                            onClick={() => setPayBooking(booking)}
                          >
                            Pay
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="outline"
                          className="size-8"
                          aria-label="Booking receipt"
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
                        <Button
                          size="icon"
                          variant="outline"
                          className="size-8"
                          aria-label="Payment history"
                          onClick={() => setHistoryBooking(booking)}
                        >
                          <History className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tablet Landscape & Laptop Table */}
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/70">
                      <TableHead className="whitespace-nowrap">Date</TableHead>
                      <TableHead>Material</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Loads</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Total</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Paid</TableHead>
                      <TableHead className="pr-5 text-right whitespace-nowrap">Remaining</TableHead>
                      <TableHead className="pl-2 whitespace-nowrap">Status</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bookings.map((booking) => {
                      const paid = getPaidAmount(booking);
                      const remaining = getRemainingAmount(booking);
                      return (
                        <TableRow key={booking.id} className="align-middle">
                          <TableCell className="whitespace-nowrap text-slate-600 tabular-nums">
                            {formatDate(booking.bookingDate)}
                          </TableCell>
                          <TableCell>
                            <p className="font-semibold text-slate-900">{booking.material}</p>
                            {booking.remarks && (
                              <p className="max-w-[200px] truncate text-xs text-slate-500">
                                {booking.remarks}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            {booking.loads} × {formatINR(booking.pricePerLoad)}
                          </TableCell>
                          <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">
                            {formatINR(booking.totalAmount)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap text-emerald-700 tabular-nums">
                            {formatINR(paid)}
                          </TableCell>
                          <TableCell className="pr-5 text-right font-semibold whitespace-nowrap tabular-nums">
                            <span className={remaining > 0 ? "text-rose-700" : "text-slate-400"}>
                              {formatINR(remaining)}
                            </span>
                          </TableCell>
                          <TableCell className="pl-2 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <DeliveryStatusBadge status={booking.deliveryStatus} />
                              <PaymentStatusBadge status={getPaymentStatus(booking)} />
                            </div>
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {booking.deliveryStatus === "PENDING" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-xs"
                                  onClick={() => {
                                    completeDelivery(booking.id);
                                    toast.success("Delivery marked completed");
                                  }}
                                >
                                  <CheckCircle2 className="mr-1 size-3.5 text-emerald-600" />
                                  Deliver
                                </Button>
                              )}
                              {remaining > 0 && (
                                <Button
                                  size="sm"
                                  className="h-7 px-2.5 text-xs"
                                  onClick={() => setPayBooking(booking)}
                                >
                                  Pay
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
                                <ReceiptText className="size-4 text-amber-600" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-8"
                                aria-label="Payment history"
                                title="Payment History"
                                onClick={() => setHistoryBooking(booking)}
                              >
                                <History className="size-4" />
                              </Button>
                            </div>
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

      {/* Bulk Payment History */}
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base">Bulk Payment History</CardTitle>
          <CardDescription>Lump-sum settlements allocated oldest-first</CardDescription>
        </CardHeader>
        <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
          {bulkPayments.length === 0 ? (
            <p className="rounded-lg border border-dashed py-8 text-center text-sm text-slate-500">
              No bulk payments recorded for this customer yet.
            </p>
          ) : (
            <div className="space-y-3">
              {bulkPayments.map((bp) => (
                <div key={bp.id} className="rounded-lg border border-slate-200 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{formatINR(bp.amount)}</span>
                      <PaymentModeBadge mode={bp.mode} />
                      <span className="text-xs text-slate-500">{formatDate(bp.date)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">{bp.notes}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => {
                          setReceiptPayload({
                            kind: "bulk",
                            bulkPayment: bp,
                            bookings,
                            customer,
                            settings: data.settings,
                          });
                        }}
                      >
                        <ReceiptText className="mr-1 size-3 text-amber-600" />
                        Receipt
                      </Button>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-600">
                    {bp.allocations.map((alloc) => (
                      <span
                        key={alloc.bookingId}
                        className="rounded bg-slate-100 px-2 py-0.5 font-medium"
                      >
                        {alloc.bookingId}: {formatINR(alloc.amount)}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <BookingFormDialog
        open={bookingOpen}
        onOpenChange={setBookingOpen}
        defaultCustomerId={customerId}
      />
      <BulkPaymentDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        defaultCustomerId={customerId}
      />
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
            customer,
            settings: data.settings,
          });
        }}
      />
      <PaymentHistoryDialog
        open={Boolean(historyBooking)}
        onOpenChange={(open) => {
          if (!open) setHistoryBooking(null);
        }}
        booking={historyBooking}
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
