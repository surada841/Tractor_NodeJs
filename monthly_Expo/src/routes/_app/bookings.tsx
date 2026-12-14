import { useMemo, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  CheckCircle2,
  Download,
  Edit2,
  Eye,
  FileDown,
  History,
  IndianRupee,
  Layers,
  MessageCircle,
  MoreHorizontal,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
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
  shareReceiptOnWhatsApp,
  type ReceiptPayload,
} from "@/components/tractor/receipt-dialog";
import { DeliveryStatusBadge, PaymentStatusBadge } from "@/components/tractor/status-badges";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { downloadCsv } from "@/lib/tractor/csv";
import { useDemoStore } from "@/lib/tractor/demo-store";
import { getPaidAmount, getPaymentStatus, getRemainingAmount } from "@/lib/tractor/finance";
import { formatDate, formatINR, todayISO } from "@/lib/tractor/format";
import { downloadReceiptPdf } from "@/lib/tractor/pdf";
import { formatLoadCode } from "@/lib/tractor/receipts";
import type { Booking } from "@/lib/tractor/types";

export const Route = createFileRoute("/_app/bookings")({
  head: () => ({
    meta: [{ title: "Load Bookings — Tractor Management" }],
  }),
  component: BookingsPage,
});

function BookingsPage() {
  const {
    data,
    activeLoadTypeNames,
    completeDelivery,
    deleteBooking,
    issueBookingReceipt,
    receipts,
  } = useDemoStore();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [deliveryFilter, setDeliveryFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [materialFilter, setMaterialFilter] = useState("ALL");

  const [formOpen, setFormOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [viewingBooking, setViewingBooking] = useState<Booking | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [payBooking, setPayBooking] = useState<Booking | null>(null);
  const [historyBooking, setHistoryBooking] = useState<Booking | null>(null);
  const [deletingBooking, setDeletingBooking] = useState<Booking | null>(null);
  const [receiptPayload, setReceiptPayload] = useState<ReceiptPayload | null>(null);
  const resolvedReceiptPayload = useMemo(
    () => attachReceiptToPayload(receiptPayload, receipts),
    [receiptPayload, receipts],
  );
  const materialFilterOptions = useMemo(
    () => Array.from(new Set([...activeLoadTypeNames, ...data.bookings.map((b) => b.material)])).filter(Boolean),
    [activeLoadTypeNames, data.bookings],
  );

  const handleViewBookingReceipt = (booking: Booking) => {
    try {
      const receipt = issueBookingReceipt(booking.id);
      setReceiptPayload({
        kind: "booking",
        booking,
        customer: customerMap.get(booking.customerId),
        settings: data.settings,
        receipt,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load receipt");
    }
  };

  const handleDownloadBookingPdf = (booking: Booking) => {
    try {
      const receipt = issueBookingReceipt(booking.id);
      const filename = downloadReceiptPdf(receipt);
      toast.success(`Downloaded ${filename}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not download PDF");
    }
  };

  const handleShareBookingWhatsApp = async (booking: Booking) => {
    try {
      const receipt = issueBookingReceipt(booking.id);
      await shareReceiptOnWhatsApp(receipt);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not prepare WhatsApp share");
    }
  };

  const handleVerifyBookingReceipt = (booking: Booking) => {
    try {
      const receipt = issueBookingReceipt(booking.id);
      void navigate({
        to: "/verify/$transactionId",
        params: { transactionId: receipt.transactionId },
        search: { token: receipt.verificationToken },
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not verify receipt");
    }
  };

  const customerMap = useMemo(
    () => new Map(data.customers.map((c) => [c.id, c])),
    [data.customers],
  );

  const hasActiveFilters =
    search.trim() !== "" ||
    deliveryFilter !== "ALL" ||
    paymentFilter !== "ALL" ||
    materialFilter !== "ALL";

  const clearFilters = () => {
    setSearch("");
    setDeliveryFilter("ALL");
    setPaymentFilter("ALL");
    setMaterialFilter("ALL");
  };

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.bookings
      .filter((booking) => {
        if (deliveryFilter !== "ALL" && booking.deliveryStatus !== deliveryFilter) return false;
        if (paymentFilter !== "ALL" && getPaymentStatus(booking) !== paymentFilter) return false;
        if (materialFilter !== "ALL" && booking.material !== materialFilter) return false;
        if (!q) return true;
        const customer = customerMap.get(booking.customerId);
        return (
          (customer?.name.toLowerCase().includes(q) ?? false) ||
          (customer?.village.toLowerCase().includes(q) ?? false) ||
          booking.material.toLowerCase().includes(q) ||
          booking.remarks.toLowerCase().includes(q)
        );
      });
  }, [customerMap, data.bookings, deliveryFilter, materialFilter, paymentFilter, search]);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-5">
        {/* Page Header */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Load Bookings
            </h1>
            <p className="text-xs text-slate-500 sm:text-sm">
              Track tractor load dispatches, deliveries, single payments, and bulk settlements.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Button
              variant="outline"
              className="h-9 w-full sm:w-auto"
              onClick={() => {
                const filename = `bookings-${todayISO()}.csv`;
                downloadCsv(filename, [
                  [
                    "Booking ID",
                    "Date",
                    "Customer",
                    "Mobile",
                    "Village",
                    "Material",
                    "Loads",
                    "Price/Load",
                    "Total",
                    "Paid",
                    "Remaining",
                    "Delivery Status",
                    "Payment Status",
                    "Remarks",
                  ],
                  ...filteredBookings.map((b) => {
                    const c = customerMap.get(b.customerId);
                    return [
                      b.id,
                      b.bookingDate,
                      c?.name ?? "Unknown",
                      c?.mobile ?? "",
                      c?.village ?? "",
                      b.material,
                      b.loads,
                      b.pricePerLoad,
                      b.totalAmount,
                      getPaidAmount(b),
                      getRemainingAmount(b),
                      b.deliveryStatus,
                      getPaymentStatus(b),
                      b.remarks,
                    ];
                  }),
                ]);
                toast.success(`Exported ${filteredBookings.length} bookings`);
              }}
            >
              <Download className="mr-1.5 size-4" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              className="h-9 w-full sm:w-auto"
              onClick={() => setBulkOpen(true)}
            >
              <Layers className="mr-1.5 size-4 text-amber-600" />
              Bulk Pay
            </Button>
            <Button
              className="h-9 w-full sm:w-auto"
              onClick={() => {
                setEditingBooking(null);
                setFormOpen(true);
              }}
            >
              <Plus className="mr-1.5 size-4" />
              New Booking
            </Button>
          </div>
        </div>

        <Card className="border-slate-200/90 bg-white shadow-xs">
          {/* Redesigned Search & Filter Bar */}
          <CardHeader className="border-b border-slate-100 p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Search Customer / Village / Remarks..."
                  className="h-10 rounded-lg border-slate-200 bg-slate-50/40 pl-9 text-sm focus-visible:bg-white"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:items-center lg:gap-2.5">
                <Select value={deliveryFilter} onValueChange={setDeliveryFilter}>
                  <SelectTrigger className="h-10 w-full rounded-lg border-slate-200 bg-white text-sm lg:w-44">
                    <SelectValue placeholder="Delivery Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Deliveries</SelectItem>
                    <SelectItem value="PENDING">Pending Delivery</SelectItem>
                    <SelectItem value="COMPLETED">Completed Delivery</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={paymentFilter} onValueChange={setPaymentFilter}>
                  <SelectTrigger className="h-10 w-full rounded-lg border-slate-200 bg-white text-sm lg:w-40">
                    <SelectValue placeholder="Payment Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Payments</SelectItem>
                    <SelectItem value="UNPAID">Unpaid</SelectItem>
                    <SelectItem value="PARTIAL">Partial</SelectItem>
                    <SelectItem value="PAID">Paid</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={materialFilter} onValueChange={setMaterialFilter}>
                  <SelectTrigger className="h-10 w-full rounded-lg border-slate-200 bg-white text-sm lg:w-44">
                    <SelectValue placeholder="Material Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Materials</SelectItem>
                    {materialFilterOptions.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  type="button"
                  variant="outline"
                  onClick={clearFilters}
                  disabled={!hasActiveFilters}
                  className="h-10 rounded-lg border-slate-200 px-3.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-45 sm:col-span-3 lg:w-auto"
                >
                  <RotateCcw className="mr-1.5 size-3.5" />
                  Clear Filters
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-4 sm:p-5">
            {filteredBookings.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 py-14 text-center">
                <Truck className="mb-2.5 size-9 text-slate-300" />
                <p className="text-sm font-semibold text-slate-700">No load bookings found</p>
                <p className="mt-1 text-xs text-slate-500">
                  {hasActiveFilters
                    ? "Try clearing active filters to see all bookings."
                    : "Create your first load booking to get started."}
                </p>
                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={clearFilters}
                  >
                    Clear Filters
                  </Button>
                )}
              </div>
            ) : (
              <>
                {/* Mobile Card View (< md) */}
                <div className="space-y-3 md:hidden">
                  {filteredBookings.map((booking) => {
                    const customer = customerMap.get(booking.customerId);
                    const paid = getPaidAmount(booking);
                    const remaining = getRemainingAmount(booking);
                    return (
                      <div
                        key={booking.id}
                        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              to="/customers/$customerId"
                              params={{ customerId: booking.customerId }}
                              className="block truncate text-sm font-semibold text-slate-900 hover:text-amber-700"
                            >
                              {customer?.name ?? "Unknown"}
                            </Link>
                            <p className="text-xs text-slate-500">
                              {formatDate(booking.bookingDate)} • {customer?.village ?? "—"}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                            <DeliveryStatusBadge status={booking.deliveryStatus} />
                            <PaymentStatusBadge status={getPaymentStatus(booking)} />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-900">{booking.material}</span>
                            <span className="text-slate-600 tabular-nums">
                              {booking.loads} {booking.loads === 1 ? "Load" : "Loads"} ×{" "}
                              {formatINR(booking.pricePerLoad)}
                            </span>
                          </div>
                          {booking.remarks && (
                            <p className="text-xs text-slate-500">{booking.remarks}</p>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs tabular-nums">
                          <div>
                            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                              Total
                            </p>
                            <p className="mt-0.5 font-bold text-slate-900">
                              {formatINR(booking.totalAmount)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                              Paid
                            </p>
                            <p className="mt-0.5 font-semibold text-emerald-700">
                              {formatINR(paid)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                              Remaining
                            </p>
                            <p
                              className={`mt-0.5 font-semibold ${
                                remaining > 0 ? "text-rose-600" : "text-slate-400"
                              }`}
                            >
                              {formatINR(remaining)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                          <div className="flex items-center gap-1.5">
                            {booking.deliveryStatus === "PENDING" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 px-2.5 text-xs"
                                onClick={() => {
                                  completeDelivery(booking.id);
                                  toast.success("Delivery completed");
                                }}
                              >
                                <CheckCircle2 className="mr-1 size-3.5 text-emerald-600" />
                                Deliver
                              </Button>
                            )}
                            {remaining > 0 && (
                              <Button
                                size="sm"
                                className="h-8 px-3 text-xs"
                                onClick={() => setPayBooking(booking)}
                              >
                                <IndianRupee className="mr-1 size-3" />
                                Pay
                              </Button>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            <Button
                              size="icon"
                              variant="outline"
                              className="size-8"
                              aria-label="View booking"
                              onClick={() => setViewingBooking(booking)}
                            >
                              <Eye className="size-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              className="size-8"
                              aria-label="Booking receipt"
                              onClick={() => handleViewBookingReceipt(booking)}
                            >
                              <ReceiptText className="size-3.5 text-amber-600" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              className="size-8"
                              aria-label="Download receipt PDF"
                              onClick={() => handleDownloadBookingPdf(booking)}
                            >
                              <FileDown className="size-3.5 text-slate-700" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              className="size-8"
                              aria-label="Share on WhatsApp"
                              onClick={() => void handleShareBookingWhatsApp(booking)}
                            >
                              <MessageCircle className="size-3.5 text-emerald-600" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              className="size-8"
                              aria-label="Verify receipt"
                              onClick={() => handleVerifyBookingReceipt(booking)}
                            >
                              <ShieldCheck className="size-3.5 text-blue-600" />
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
                            <Button
                              size="icon"
                              variant="outline"
                              className="size-8 disabled:cursor-not-allowed disabled:text-slate-300 disabled:opacity-50"
                              aria-label="Edit booking"
                              disabled={paid > 0}
                              title={paid > 0 ? "Cannot edit booking after payment" : "Edit booking"}
                              onClick={() => {
                                if (paid > 0) return;
                                setEditingBooking(booking);
                                setFormOpen(true);
                              }}
                            >
                              <Edit2 className="size-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              className="size-8 text-rose-600 hover:text-rose-700 disabled:cursor-not-allowed disabled:text-slate-300 disabled:opacity-50"
                              aria-label="Delete booking"
                              disabled={paid > 0 && paid < booking.totalAmount}
                              title={
                                paid > 0 && paid < booking.totalAmount
                                  ? "Cannot delete partially paid booking"
                                  : "Delete booking"
                              }
                              onClick={() => {
                                if (paid > 0 && paid < booking.totalAmount) return;
                                setDeletingBooking(booking);
                              }}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop & Tablet 10-Column Table View */}
                <div className="hidden overflow-hidden rounded-lg border border-slate-200 md:block">
                  <div className="max-h-[70vh] overflow-auto">
                    <Table className="w-full min-w-[960px]">
                      <TableHeader className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/95 backdrop-blur-xs">
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-[9%] px-3 py-3 text-xs font-semibold tracking-wide text-slate-600 uppercase whitespace-nowrap">
                            Booking Date
                          </TableHead>
                          <TableHead className="w-[13%] px-3 py-3 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                            Customer
                          </TableHead>
                          <TableHead className="w-[12%] px-3 py-3 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                            Material
                          </TableHead>
                          <TableHead className="w-[10%] px-3 py-3 text-xs font-semibold tracking-wide text-slate-600 uppercase whitespace-nowrap">
                            Loads
                          </TableHead>
                          <TableHead className="w-[11%] px-3 py-3 text-right text-xs font-semibold tracking-wide text-slate-600 uppercase whitespace-nowrap">
                            Total Amount
                          </TableHead>
                          <TableHead className="w-[9%] px-3 py-3 text-right text-xs font-semibold tracking-wide text-slate-600 uppercase whitespace-nowrap">
                            Paid Amount
                          </TableHead>
                          <TableHead className="w-[10%] px-3 py-3 text-right text-xs font-semibold tracking-wide text-slate-600 uppercase whitespace-nowrap">
                            Remaining
                          </TableHead>
                          <TableHead className="w-[9%] px-3 py-3 text-center text-xs font-semibold tracking-wide text-slate-600 uppercase whitespace-nowrap">
                            Delivery
                          </TableHead>
                          <TableHead className="w-[9%] px-3 py-3 text-center text-xs font-semibold tracking-wide text-slate-600 uppercase whitespace-nowrap">
                            Payment
                          </TableHead>
                          <TableHead className="w-[8%] min-w-[176px] px-3 py-3 text-right text-xs font-semibold tracking-wide text-slate-600 uppercase whitespace-nowrap">
                            Actions
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredBookings.map((booking) => {
                          const customer = customerMap.get(booking.customerId);
                          const paid = getPaidAmount(booking);
                          const remaining = getRemainingAmount(booking);
                          return (
                            <TableRow
                              key={booking.id}
                              className="border-b border-slate-100 align-middle transition-colors hover:bg-slate-50/80"
                            >
                              {/* 1. Booking Date */}
                              <TableCell className="px-3 py-3.5 text-xs font-medium text-slate-600 whitespace-nowrap tabular-nums sm:text-sm">
                                {formatDate(booking.bookingDate)}
                              </TableCell>

                              {/* 2. Customer */}
                              <TableCell className="px-3 py-3.5">
                                <Link
                                  to="/customers/$customerId"
                                  params={{ customerId: booking.customerId }}
                                  className="block truncate font-semibold text-slate-900 hover:text-amber-700 hover:underline"
                                >
                                  {customer?.name ?? "Unknown"}
                                </Link>
                                <p className="mt-0.5 hidden truncate text-xs text-slate-500 lg:block">
                                  {customer?.village ?? "—"}
                                </p>
                              </TableCell>

                              {/* 3. Material */}
                              <TableCell className="px-3 py-3.5">
                                <p className="font-semibold text-slate-900">{booking.material}</p>
                                {booking.remarks && (
                                  <p
                                    title={booking.remarks}
                                    className="mt-0.5 hidden max-w-[175px] truncate text-xs text-slate-500 lg:block"
                                  >
                                    {booking.remarks}
                                  </p>
                                )}
                              </TableCell>

                              {/* 4. Loads */}
                              <TableCell className="px-3 py-3.5 text-sm whitespace-nowrap tabular-nums">
                                <span className="font-medium text-slate-800">
                                  {booking.loads} {booking.loads === 1 ? "Load" : "Loads"}
                                </span>
                                <span className="hidden text-xs text-slate-500 lg:inline">
                                  {" "}
                                  × {formatINR(booking.pricePerLoad)}
                                </span>
                              </TableCell>

                              {/* 5. Total Amount */}
                              <TableCell className="px-3 py-3.5 text-right text-sm font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                {formatINR(booking.totalAmount)}
                              </TableCell>

                              {/* 6. Paid Amount */}
                              <TableCell className="px-3 py-3.5 text-right text-sm font-medium text-emerald-700 whitespace-nowrap tabular-nums">
                                {formatINR(paid)}
                              </TableCell>

                              {/* 7. Remaining Amount */}
                              <TableCell className="px-3 py-3.5 text-right text-sm font-semibold whitespace-nowrap tabular-nums">
                                <span
                                  className={remaining > 0 ? "text-rose-600" : "text-slate-400"}
                                >
                                  {formatINR(remaining)}
                                </span>
                              </TableCell>

                              {/* 8. Delivery Status */}
                              <TableCell className="px-3 py-3.5 text-center whitespace-nowrap">
                                <DeliveryStatusBadge status={booking.deliveryStatus} />
                              </TableCell>

                              {/* 9. Payment Status */}
                              <TableCell className="px-3 py-3.5 text-center whitespace-nowrap">
                                <PaymentStatusBadge status={getPaymentStatus(booking)} />
                              </TableCell>

                              {/* 10. Actions */}
                              <TableCell className="px-3 py-3.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <div className="flex w-[76px] justify-end">
                                    {booking.deliveryStatus === "PENDING" ? (
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-7 rounded-md border-slate-200 px-2 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                                            onClick={() => {
                                              completeDelivery(booking.id);
                                              toast.success("Delivery marked completed");
                                            }}
                                          >
                                            <CheckCircle2 className="mr-1 size-3.5 text-emerald-600" />
                                            Deliver
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>Mark Delivered</TooltipContent>
                                      </Tooltip>
                                    ) : (
                                      <span className="text-xs text-slate-300 select-none">—</span>
                                    )}
                                  </div>

                                  <div className="flex w-[58px] justify-end">
                                    {remaining > 0 ? (
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button
                                            size="sm"
                                            className="h-7 rounded-md px-2.5 text-xs font-medium"
                                            onClick={() => setPayBooking(booking)}
                                          >
                                            Pay
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>Add Payment</TooltipContent>
                                      </Tooltip>
                                    ) : (
                                      <span className="text-xs text-slate-300 select-none">—</span>
                                    )}
                                  </div>

                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        size="icon"
                                        variant="ghost"
                                        className="size-8 rounded-md text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                                        aria-label="View Receipt"
                                        onClick={() => handleViewBookingReceipt(booking)}
                                      >
                                        <ReceiptText className="size-4 text-amber-600" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>View Receipt</TooltipContent>
                                  </Tooltip>

                                  <DropdownMenu>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <DropdownMenuTrigger asChild>
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            className="size-8 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                            aria-label="More booking actions"
                                          >
                                            <MoreHorizontal className="size-4" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                      </TooltipTrigger>
                                      <TooltipContent>More Actions</TooltipContent>
                                    </Tooltip>
                                    <DropdownMenuContent align="end" className="w-56">
                                      <DropdownMenuItem onClick={() => setViewingBooking(booking)}>
                                        <Eye className="mr-2 size-4 text-slate-600" />
                                        View Booking
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => handleViewBookingReceipt(booking)}
                                      >
                                        <ReceiptText className="mr-2 size-4 text-amber-600" />
                                        View Receipt
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => handleDownloadBookingPdf(booking)}
                                      >
                                        <FileDown className="mr-2 size-4 text-slate-700" />
                                        Download Receipt PDF
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => void handleShareBookingWhatsApp(booking)}
                                      >
                                        <MessageCircle className="mr-2 size-4 text-emerald-600" />
                                        Share Receipt on WhatsApp
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => handleVerifyBookingReceipt(booking)}
                                      >
                                        <ShieldCheck className="mr-2 size-4 text-blue-600" />
                                        Verify Receipt
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      {booking.deliveryStatus === "PENDING" && (
                                        <DropdownMenuItem
                                          onClick={() => {
                                            completeDelivery(booking.id);
                                            toast.success("Delivery marked completed");
                                          }}
                                        >
                                          <CheckCircle2 className="mr-2 size-4 text-emerald-600" />
                                          Mark Delivered
                                        </DropdownMenuItem>
                                      )}
                                      {remaining > 0 && (
                                        <DropdownMenuItem onClick={() => setPayBooking(booking)}>
                                          <IndianRupee className="mr-2 size-4 text-slate-600" />
                                          Add Payment
                                        </DropdownMenuItem>
                                      )}
                                      <DropdownMenuItem onClick={() => setHistoryBooking(booking)}>
                                        <History className="mr-2 size-4 text-slate-600" />
                                        View Payment History
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        disabled={paid > 0}
                                        className="data-[disabled]:pointer-events-none data-[disabled]:text-slate-400 data-[disabled]:opacity-50"
                                        onClick={() => {
                                          if (paid > 0) return;
                                          setEditingBooking(booking);
                                          setFormOpen(true);
                                        }}
                                      >
                                        <Edit2 className="mr-2 size-4 text-slate-600" />
                                        Edit Booking
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        disabled={paid > 0 && paid < booking.totalAmount}
                                        className="text-rose-600 focus:text-rose-600 data-[disabled]:pointer-events-none data-[disabled]:text-slate-400 data-[disabled]:opacity-50"
                                        onClick={() => {
                                          if (paid > 0 && paid < booking.totalAmount) return;
                                          setDeletingBooking(booking);
                                        }}
                                      >
                                        <Trash2 className="mr-2 size-4" />
                                        Delete Booking
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <BookingFormDialog
          open={formOpen}
          onOpenChange={(open) => {
            setFormOpen(open);
            if (!open) setEditingBooking(null);
          }}
          booking={editingBooking}
        />
        <BulkPaymentDialog open={bulkOpen} onOpenChange={setBulkOpen} />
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

        <Dialog
          open={Boolean(viewingBooking)}
          onOpenChange={(open) => {
            if (!open) setViewingBooking(null);
          }}
        >
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Truck className="size-5 text-amber-600" />
                Load Booking Details
              </DialogTitle>
              <DialogDescription>
                {viewingBooking
                  ? `${formatLoadCode(viewingBooking.loadNumber ?? 1)} • Booked ${formatDate(viewingBooking.bookingDate)}`
                  : ""}
              </DialogDescription>
            </DialogHeader>
            {viewingBooking && (() => {
              const c = customerMap.get(viewingBooking.customerId);
              const latestRcp =
                receipts.find(
                  (r) => r.bookingId === viewingBooking.id && r.receiptStatus === "FINALIZED",
                ) ?? receipts.find((r) => r.bookingId === viewingBooking.id);
              const paid = getPaidAmount(viewingBooking);
              const rem = getRemainingAmount(viewingBooking);
              return (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-500">Customer</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">
                        {c?.name ?? "Unknown"}
                      </p>
                      <p className="text-slate-600">{c?.village ?? "—"}</p>
                      <p className="font-mono text-slate-500">{c?.mobile ?? "—"}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase text-slate-500">Material &amp; Loads</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">
                        {viewingBooking.material}
                      </p>
                      <p className="text-slate-600">
                        {viewingBooking.loads} loads × {formatINR(viewingBooking.pricePerLoad)}
                      </p>
                      {viewingBooking.vehicleInfo && (
                        <p className="text-slate-500">Vehicle: {viewingBooking.vehicleInfo}</p>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 p-3 text-center">
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">Total</p>
                      <p className="font-bold text-slate-900">{formatINR(viewingBooking.totalAmount)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">Paid</p>
                      <p className="font-bold text-emerald-700">{formatINR(paid)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">Balance</p>
                      <p className="font-bold text-rose-700">{formatINR(rem)}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <DeliveryStatusBadge status={viewingBooking.deliveryStatus} />
                      <PaymentStatusBadge status={getPaymentStatus(viewingBooking)} />
                    </div>
                    {latestRcp && (
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {latestRcp.transactionId}
                      </Badge>
                    )}
                  </div>
                  {viewingBooking.remarks && (
                    <p className="rounded-md bg-slate-50 p-2.5 text-slate-600">
                      <span className="font-semibold">Remarks:</span> {viewingBooking.remarks}
                    </p>
                  )}
                  <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const target = viewingBooking;
                        setViewingBooking(null);
                        handleViewBookingReceipt(target);
                      }}
                    >
                      <ReceiptText className="mr-1.5 size-3.5 text-amber-600" />
                      Open Receipt
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDownloadBookingPdf(viewingBooking)}
                    >
                      <FileDown className="mr-1.5 size-3.5" />
                      Download PDF
                    </Button>
                  </div>
                </div>
              );
            })()}
          </DialogContent>
        </Dialog>

        <AlertDialog
          open={Boolean(deletingBooking)}
          onOpenChange={(open) => {
            if (!open) setDeletingBooking(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete load booking?</AlertDialogTitle>
              <AlertDialogDescription>
                This removes the {deletingBooking?.material} booking from{" "}
                {deletingBooking ? formatDate(deletingBooking.bookingDate) : ""} and its payment
                entries.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-rose-600 hover:bg-rose-700"
                onClick={() => {
                  if (!deletingBooking) return;
                  deleteBooking(deletingBooking.id);
                  toast.success("Booking deleted");
                  setDeletingBooking(null);
                }}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </TooltipProvider>
  );
}
