import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Layers, Plus, ReceiptText } from "lucide-react";
import { toast } from "sonner";

import {
  attachReceiptToPayload,
  ReceiptDialog,
  type ReceiptPayload,
} from "@/components/tractor/receipt-dialog";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useDemoStore } from "@/lib/tractor/demo-store";
import {
  calculateBulkAllocation,
  getCustomerTotals,
  getPaidAmount,
  getRemainingAmount,
} from "@/lib/tractor/finance";
import { formatDate, formatINR, todayISO } from "@/lib/tractor/format";
import {
  PAYMENT_MODES,
  type Booking,
  type DeliveryStatus,
  type MaterialType,
  type Payment,
  type PaymentMode,
} from "@/lib/tractor/types";
import { PaymentModeBadge } from "./status-badges";

interface BookingFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking?: Booking | null;
  defaultCustomerId?: string;
}

export function BookingFormDialog({
  open,
  onOpenChange,
  booking,
  defaultCustomerId,
}: BookingFormDialogProps) {
  const { data, activeLoadTypeNames, saveBooking } = useDemoStore();
  const [receiptPayload, setReceiptPayload] = useState<ReceiptPayload | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerOpen, setCustomerOpen] = useState(false);
  const [bookingDate, setBookingDate] = useState(todayISO());
  const [material, setMaterial] = useState<MaterialType>("");
  const [materialQuery, setMaterialQuery] = useState("");
  const [materialOpen, setMaterialOpen] = useState(false);
  const loadTypeOptions = useMemo(() => {
    const set = new Set(activeLoadTypeNames);
    if (booking?.material) set.add(booking.material);
    return [...set];
  }, [activeLoadTypeNames, booking?.material]);
  const filteredCustomers = useMemo(() => {
    const q = customerQuery.trim().toLowerCase();
    if (!q) return data.customers;
    return data.customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.village.toLowerCase().includes(q) ||
        c.mobile.toLowerCase().includes(q),
    );
  }, [customerQuery, data.customers]);
  const filteredMaterials = useMemo(() => {
    const q = materialQuery.trim().toLowerCase();
    if (!q) return loadTypeOptions;
    return loadTypeOptions.filter((m) => m.toLowerCase().includes(q));
  }, [loadTypeOptions, materialQuery]);
  const [loads, setLoads] = useState("");
  const [pricePerLoad, setPricePerLoad] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [manualTotal, setManualTotal] = useState(false);
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>("PENDING");
  const [vehicleInfo, setVehicleInfo] = useState("");
  const [remarks, setRemarks] = useState("");
  const [initialAmount, setInitialAmount] = useState("0");
  const [initialMode, setInitialMode] = useState<PaymentMode>("CASH");
  const [initialNotes, setInitialNotes] = useState("Advance");

  useEffect(() => {
    if (!open) return;
    if (booking) {
      const matchedCustomer = data.customers.find((c) => c.id === booking.customerId);
      setCustomerId(booking.customerId);
      setCustomerQuery(
        matchedCustomer ? `${matchedCustomer.name} (${matchedCustomer.village})` : "",
      );
      setCustomerOpen(false);
      setBookingDate(booking.bookingDate);
      setMaterial(booking.material);
      setMaterialQuery(booking.material);
      setMaterialOpen(false);
      setLoads(String(booking.loads));
      setPricePerLoad(String(booking.pricePerLoad));
      setTotalAmount(String(booking.totalAmount));
      setManualTotal(false);
      setDeliveryStatus(booking.deliveryStatus);
      setVehicleInfo(booking.vehicleInfo ?? "");
      setRemarks(booking.remarks);
      setInitialAmount("0");
      setInitialMode("CASH");
      setInitialNotes("Advance");
    } else {
      const presetCustomer = defaultCustomerId
        ? data.customers.find((c) => c.id === defaultCustomerId)
        : undefined;
      setCustomerId(presetCustomer?.id ?? "");
      setCustomerQuery(
        presetCustomer ? `${presetCustomer.name} (${presetCustomer.village})` : "",
      );
      setCustomerOpen(false);
      setBookingDate(todayISO());
      setMaterial("");
      setMaterialQuery("");
      setMaterialOpen(false);
      setLoads("");
      setPricePerLoad("");
      setTotalAmount("");
      setManualTotal(false);
      setDeliveryStatus("PENDING");
      setVehicleInfo("");
      setRemarks("");
      setInitialAmount("0");
      setInitialMode("CASH");
      setInitialNotes("Advance");
    }
  }, [booking, data.customers, defaultCustomerId, open]);

  const handleLoadsOrPriceChange = (nextLoads: string, nextPrice: string) => {
    setLoads(nextLoads);
    setPricePerLoad(nextPrice);
    if (!manualTotal) {
      if (nextLoads.trim() === "" || nextPrice.trim() === "") {
        setTotalAmount("");
        return;
      }
      const l = Number(nextLoads);
      const p = Number(nextPrice);
      if (Number.isFinite(l) && Number.isFinite(p) && l >= 0 && p >= 0) {
        setTotalAmount(String(Math.round(l * p)));
      } else {
        setTotalAmount("");
      }
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!customerId) {
      toast.error("Please search and select a customer from the list.");
      return;
    }
    if (!material) {
      toast.error("Please search and select a material from the list.");
      return;
    }
    try {
      const parsedTotal = Number(totalAmount);
      const parsedAdvance = Number(initialAmount);
      const saved = saveBooking({
        ...(booking ? { id: booking.id } : {}),
        customerId,
        bookingDate,
        material,
        loads: Number(loads),
        pricePerLoad: Number(pricePerLoad),
        totalAmount: parsedTotal,
        deliveryStatus,
        ...(vehicleInfo.trim() ? { vehicleInfo: vehicleInfo.trim() } : {}),
        remarks,
        ...(!booking && parsedAdvance > 0
          ? {
              initialPayment: {
                amount: parsedAdvance,
                mode: initialMode,
                notes: initialNotes,
              },
            }
          : {}),
      });
      toast.success(booking ? "Booking updated" : "Load booking created");
      onOpenChange(false);
      if (!booking && parsedAdvance > 0 && saved.payments[0]) {
        setReceiptPayload({
          kind: "payment",
          booking: saved,
          payment: saved.payments[0],
          customer: data.customers.find((c) => c.id === customerId),
          settings: data.settings,
        });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save booking");
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{booking ? "Edit Load Booking" : "New Load Booking"}</DialogTitle>
          <DialogDescription>
            Record material loads, pricing, delivery status, and optional advance payment.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="booking-customer-search">Customer</Label>
                <Link
                  to="/customers"
                  className="text-xs font-medium text-amber-700 hover:underline"
                  onClick={() => onOpenChange(false)}
                >
                  Manage in Customers
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="booking-customer-search"
                  type="text"
                  autoComplete="off"
                  placeholder="Type to search customer name, mobile, or village..."
                  value={customerQuery}
                  onFocus={() => setCustomerOpen(true)}
                  onBlur={() => setTimeout(() => setCustomerOpen(false), 150)}
                  onChange={(e) => {
                    setCustomerQuery(e.target.value);
                    setCustomerId("");
                    setCustomerOpen(true);
                  }}
                  required
                />
                {customerOpen && (
                  <div className="absolute z-50 mt-1 max-h-52 w-full overflow-y-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg">
                    {filteredCustomers.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-slate-500">
                        No matching customers found.
                      </div>
                    ) : (
                      filteredCustomers.map((customer) => (
                        <button
                          key={customer.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setCustomerId(customer.id);
                            setCustomerQuery(`${customer.name} (${customer.village})`);
                            setCustomerOpen(false);
                          }}
                          className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-amber-50 ${
                            customer.id === customerId ? "bg-amber-50 font-medium text-amber-900" : "text-slate-800"
                          }`}
                        >
                          <span>
                            {customer.name}{" "}
                            <span className="text-xs text-slate-500">({customer.village})</span>
                          </span>
                          <span className="text-xs text-slate-400">{customer.mobile}</span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="booking-date">Booking Date</Label>
              <Input
                id="booking-date"
                type="date"
                value={bookingDate}
                onChange={(e) => setBookingDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="booking-material-search">Material</Label>
                <Link
                  to="/master-data"
                  className="text-xs font-medium text-amber-700 hover:underline"
                  onClick={() => onOpenChange(false)}
                >
                  Manage in Master Data
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="booking-material-search"
                  type="text"
                  autoComplete="off"
                  placeholder="Type to search material..."
                  value={materialQuery}
                  onFocus={() => setMaterialOpen(true)}
                  onBlur={() => setTimeout(() => setMaterialOpen(false), 150)}
                  onChange={(e) => {
                    setMaterialQuery(e.target.value);
                    setMaterial("");
                    setMaterialOpen(true);
                  }}
                  required
                />
                {materialOpen && (
                  <div className="absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg">
                    {filteredMaterials.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-slate-500">
                        No matching materials found.
                      </div>
                    ) : (
                      filteredMaterials.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setMaterial(item as MaterialType);
                            setMaterialQuery(item);
                            setMaterialOpen(false);
                          }}
                          className={`block w-full px-3 py-2 text-left text-sm hover:bg-amber-50 ${
                            item === material ? "bg-amber-50 font-medium text-amber-900" : "text-slate-800"
                          }`}
                        >
                          {item}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="booking-loads">Loads</Label>
              <Input
                id="booking-loads"
                type="number"
                min="1"
                step="1"
                placeholder="Enter loads"
                value={loads}
                onChange={(e) => handleLoadsOrPriceChange(e.target.value, pricePerLoad)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="booking-price">Price / Load (INR)</Label>
              <Input
                id="booking-price"
                type="number"
                min="1"
                placeholder="Enter price per load"
                value={pricePerLoad}
                onChange={(e) => handleLoadsOrPriceChange(loads, e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="booking-total">Total Amount (INR)</Label>
              <Input
                id="booking-total"
                type="number"
                min="1"
                placeholder="Auto-calculated (Loads × Price)"
                value={totalAmount}
                onChange={(e) => {
                  setManualTotal(true);
                  setTotalAmount(e.target.value);
                }}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Delivery Status</Label>
              <Select
                value={deliveryStatus}
                onValueChange={(v) => setDeliveryStatus(v as DeliveryStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="COMPLETED">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="booking-vehicle">Tractor / Vehicle Details</Label>
              <Input
                id="booking-vehicle"
                placeholder="e.g., AP 05 TX 4412 (John Deere 5310)"
                value={vehicleInfo}
                onChange={(e) => setVehicleInfo(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="booking-remarks">Site / Remarks</Label>
              <Textarea
                id="booking-remarks"
                rows={2}
                placeholder="e.g., Foundation sand near main gate"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>
          </div>

          {!booking && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
                Optional Advance Payment
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="adv-amount" className="text-xs">
                    Amount
                  </Label>
                  <Input
                    id="adv-amount"
                    type="number"
                    min="0"
                    value={initialAmount}
                    onChange={(e) => setInitialAmount(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Mode</Label>
                  <Select
                    value={initialMode}
                    onValueChange={(v) => setInitialMode(v as PaymentMode)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_MODES.map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="adv-notes" className="text-xs">
                    Notes
                  </Label>
                  <Input
                    id="adv-notes"
                    value={initialNotes}
                    onChange={(e) => setInitialNotes(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">{booking ? "Save Changes" : "Create Booking"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <ReceiptDialog
      open={Boolean(receiptPayload)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setReceiptPayload(null);
      }}
      payload={receiptPayload}
    />
    </>
  );
}

interface AddPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking: Booking | null;
  onPaymentRecorded?: (payment: Payment, booking: Booking) => void;
}

export function AddPaymentDialog({
  open,
  onOpenChange,
  booking,
  onPaymentRecorded,
}: AddPaymentDialogProps) {
  const { data, addBookingPayment } = useDemoStore();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [mode, setMode] = useState<PaymentMode>("CASH");
  const [notes, setNotes] = useState("");

  const remaining = booking ? getRemainingAmount(booking) : 0;
  const customer = booking ? data.customers.find((c) => c.id === booking.customerId) : null;

  useEffect(() => {
    if (!open || !booking) return;
    setAmount(String(getRemainingAmount(booking)));
    setDate(todayISO());
    setMode("UPI");
    setNotes("");
  }, [booking, open]);

  if (!booking) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const created = addBookingPayment({
        bookingId: booking.id,
        amount: Number(amount),
        date,
        mode,
        notes,
      });
      toast.success("Payment recorded");
      onOpenChange(false);
      onPaymentRecorded?.(created, {
        ...booking,
        payments: [...booking.payments, created],
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add payment");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record Load Payment</DialogTitle>
          <DialogDescription>
            {customer?.name ?? "Customer"} • {booking.material} ({booking.loads} loads)
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
          <div>
            <p className="text-slate-500">Total</p>
            <p className="font-semibold">{formatINR(booking.totalAmount)}</p>
          </div>
          <div>
            <p className="text-slate-500">Paid</p>
            <p className="font-semibold text-emerald-700">{formatINR(getPaidAmount(booking))}</p>
          </div>
          <div>
            <p className="text-slate-500">Remaining</p>
            <p className="font-semibold text-rose-700">{formatINR(remaining)}</p>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pay-amount">Amount (INR)</Label>
              <Input
                id="pay-amount"
                type="number"
                min="1"
                max={remaining}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pay-date">Date</Label>
              <Input
                id="pay-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Payment Mode</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as PaymentMode)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_MODES.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pay-notes">Notes</Label>
            <Input
              id="pay-notes"
              placeholder="e.g., GPay transfer"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">
              <Plus className="mr-1.5 size-4" />
              Save Payment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PaymentHistoryDialog({
  open,
  onOpenChange,
  booking,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking: Booking | null;
}) {
  const { data, receipts, issueBookingReceipt } = useDemoStore();
  const [receiptPayload, setReceiptPayload] = useState<ReceiptPayload | null>(null);

  if (!booking) return null;
  const customer = data.customers.find((c) => c.id === booking.customerId);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Payment History</DialogTitle>
            <DialogDescription>
              {customer?.name ?? "Customer"} • {booking.material} on{" "}
              {formatDate(booking.bookingDate)}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5">
            {booking.payments.length === 0 ? (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-slate-500">
                No payments recorded for this booking yet.
              </p>
            ) : (
              booking.payments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{formatINR(payment.amount)}</span>
                      <PaymentModeBadge mode={payment.mode} />
                      <Badge variant="secondary" className="text-[10px]">
                        {payment.source === "bulk" ? "Bulk Allocation" : "Direct"}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      {formatDate(payment.date)} • {payment.notes || "—"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 shrink-0 text-xs"
                    onClick={() => {
                      const matchingReceipt = receipts.find((r) => r.paymentId === payment.id);
                      setReceiptPayload({
                        kind: "payment",
                        payment,
                        booking,
                        customer,
                        settings: data.settings,
                        ...(matchingReceipt ? { receipt: matchingReceipt } : {}),
                      });
                    }}
                  >
                    <ReceiptText className="mr-1 size-3.5 text-amber-600" />
                    Receipt
                  </Button>
                </div>
              ))
            )}
          </div>
          <DialogFooter className="sm:justify-between">
            <Button
              type="button"
              variant="outline"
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
              <ReceiptText className="mr-1.5 size-4 text-amber-600" />
              Booking Invoice
            </Button>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReceiptDialog
        open={Boolean(receiptPayload)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setReceiptPayload(null);
        }}
        payload={receiptPayload}
      />
    </>
  );
}

export function BulkPaymentDialog({
  open,
  onOpenChange,
  defaultCustomerId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCustomerId?: string;
}) {
  const { data, receipts, addBulkPayment } = useDemoStore();
  const [customerId, setCustomerId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [mode, setMode] = useState<PaymentMode>("UPI");
  const [notes, setNotes] = useState("Bulk settlement");
  const [receiptPayload, setReceiptPayload] = useState<ReceiptPayload | null>(null);
  const isLockedToCustomer = Boolean(defaultCustomerId);

  const customersWithBalance = useMemo(() => {
    return data.customers
      .map((customer) => {
        const bookings = data.bookings.filter((b) => b.customerId === customer.id);
        const dueBookingsCount = bookings.filter((b) => getRemainingAmount(b) > 0).length;
        const totals = getCustomerTotals(bookings);
        return { customer, remaining: totals.remaining, dueBookingsCount };
      })
      // Only customers with 2+ unpaid/partial bookings qualify for bulk payment.
      .filter((item) => item.remaining > 0 && item.dueBookingsCount >= 2);
  }, [data.bookings, data.customers]);

  useEffect(() => {
    if (!open) return;
    const preferred = defaultCustomerId || (customersWithBalance[0]?.customer.id ?? "");
    setCustomerId(preferred);
    setAmount("");
    setDate(todayISO());
    setMode("UPI");
    setNotes("Bulk settlement");
  }, [customersWithBalance, defaultCustomerId, open]);

  const selectedCustomer = useMemo(
    () => data.customers.find((c) => c.id === (defaultCustomerId || customerId)),
    [customerId, data.customers, defaultCustomerId],
  );

  const resolvedReceiptPayload = useMemo(
    () => attachReceiptToPayload(receiptPayload, receipts),
    [receiptPayload, receipts],
  );

  const customerBookings = useMemo(() => {
    const activeId = defaultCustomerId || customerId;
    return data.bookings.filter((b) => b.customerId === activeId);
  }, [customerId, data.bookings, defaultCustomerId]);
  const outstanding = getCustomerTotals(customerBookings).remaining;

  const preview = useMemo(() => {
    const activeCustomerId = defaultCustomerId || customerId;
    const num = Number(amount);
    if (!activeCustomerId || !Number.isFinite(num) || num <= 0) {
      return { allocations: [] as Array<{ bookingId: string; amount: number }>, error: "" };
    }
    try {
      return { allocations: calculateBulkAllocation(num, customerBookings), error: "" };
    } catch (err) {
      return {
        allocations: [] as Array<{ bookingId: string; amount: number }>,
        error: err instanceof Error ? err.message : "Invalid amount",
      };
    }
  }, [amount, customerBookings, customerId]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const targetCustomerId = defaultCustomerId || customerId;
    try {
      const bulkPayment = addBulkPayment({
        customerId: targetCustomerId,
        amount: Number(amount),
        date,
        mode,
        notes,
      });
      toast.success("Bulk payment allocated across oldest open bookings");
      onOpenChange(false);
      setReceiptPayload({
        kind: "bulk",
        bulkPayment,
        bookings: customerBookings,
        customer: data.customers.find((c) => c.id === targetCustomerId),
        settings: data.settings,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Bulk payment failed");
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Layers className="size-5 text-amber-600" />
              Bulk Payment (Oldest-First Allocation)
            </DialogTitle>
          </DialogHeader>

          {isLockedToCustomer && (outstanding <= 0 || !selectedCustomer) ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-slate-500">
              {selectedCustomer
                ? `${selectedCustomer.name} has zero outstanding balance.`
                : "Selected customer not found."}
            </div>
          ) : !isLockedToCustomer && customersWithBalance.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-slate-500">
              All customers have zero outstanding balance.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {isLockedToCustomer && selectedCustomer ? (
                <div className="space-y-1.5">
                  <Label>Selected Customer</Label>
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{selectedCustomer.name}</p>
                      <p className="text-xs text-slate-500">
                        {selectedCustomer.village} • {selectedCustomer.mobile}
                      </p>
                    </div>
                    <span className="font-semibold text-rose-700">
                      Due: {formatINR(outstanding)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label>Customer with Outstanding Balance</Label>
                    <Link
                      to="/customers"
                      className="text-xs font-medium text-amber-700 hover:underline"
                      onClick={() => onOpenChange(false)}
                    >
                      Manage in Customers
                    </Link>
                  </div>
                  <Select value={customerId} onValueChange={setCustomerId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select customer" />
                    </SelectTrigger>
                    <SelectContent>
                      {customersWithBalance.map(({ customer, remaining }) => (
                        <SelectItem key={customer.id} value={customer.id}>
                          {customer.name} — Due: {formatINR(remaining)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <span>Total Outstanding Balance</span>
                <span className="font-semibold">{formatINR(outstanding)}</span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-amount">Amount (INR)</Label>
                  <Input
                    id="bulk-amount"
                    type="number"
                    min="1"
                    max={outstanding}
                    placeholder={String(outstanding)}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-date">Date</Label>
                  <Input
                    id="bulk-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Mode</Label>
                  <Select value={mode} onValueChange={(v) => setMode(v as PaymentMode)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_MODES.map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bulk-notes">Notes</Label>
                <Input id="bulk-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>

              {preview.error && (
                <p className="text-xs font-medium text-rose-600">{preview.error}</p>
              )}

              {preview.allocations.length > 0 && (
                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Allocation Preview
                  </p>
                  {preview.allocations.map((alloc) => {
                    const target = customerBookings.find((b) => b.id === alloc.bookingId);
                    return (
                      <div
                        key={alloc.bookingId}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-slate-700">
                          {target
                            ? `${formatDate(target.bookingDate)} • ${target.material}`
                            : alloc.bookingId}
                        </span>
                        <span className="font-semibold text-emerald-700">
                          +{formatINR(alloc.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={Boolean(preview.error) || preview.allocations.length === 0}
                >
                  Apply Bulk Payment
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ReceiptDialog
        open={Boolean(resolvedReceiptPayload)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setReceiptPayload(null);
        }}
        payload={resolvedReceiptPayload}
      />
    </>
  );
}
