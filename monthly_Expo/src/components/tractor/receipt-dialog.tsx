import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import {
  Copy,
  Download,
  MessageCircle,
  Printer,
  ReceiptText,
  ShieldCheck,
  Tractor,
} from "lucide-react";
import { toast } from "sonner";

import { QrCodeSvg } from "@/components/tractor/qr-code";
import { PaymentModeBadge } from "@/components/tractor/status-badges";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getPaidAmount, getPaymentStatus, getRemainingAmount } from "@/lib/tractor/finance";
import { formatDate, formatINR } from "@/lib/tractor/format";
import { buildReceiptPdfBlob, downloadReceiptPdf } from "@/lib/tractor/pdf";
import {
  buildReceiptQrPayload,
  buildWhatsAppMessage,
  buildWhatsAppUrl,
} from "@/lib/tractor/receipts";
import type {
  Booking,
  BulkPayment,
  BusinessSettings,
  Customer,
  Payment,
  TransactionReceipt,
} from "@/lib/tractor/types";

export type ReceiptPayload =
  | {
      kind: "receipt";
      receipt: TransactionReceipt;
    }
  | {
      kind: "booking";
      booking: Booking;
      customer: Customer | undefined;
      settings: BusinessSettings;
      receipt?: TransactionReceipt;
    }
  | {
      kind: "payment";
      payment: Payment;
      booking: Booking;
      customer: Customer | undefined;
      settings: BusinessSettings;
      receipt?: TransactionReceipt;
    }
  | {
      kind: "bulk";
      bulkPayment: BulkPayment;
      bookings: Booking[];
      customer: Customer | undefined;
      settings: BusinessSettings;
      receipt?: TransactionReceipt;
    };

function resolveActiveReceipt(payload: ReceiptPayload): TransactionReceipt | undefined {
  return payload.receipt;
}

/**
 * Resolves the authoritative FINALIZED TransactionReceipt for a ReceiptPayload
 * from the current reactive store receipts, eliminating post-mutation closure races.
 */
export function attachReceiptToPayload(
  payload: ReceiptPayload | null,
  receipts: TransactionReceipt[],
): ReceiptPayload | null {
  if (!payload || payload.kind === "receipt" || payload.receipt) return payload;
  if (payload.kind === "payment") {
    const match =
      receipts.find(
        (r) =>
          r.receiptStatus === "FINALIZED" &&
          (r.paymentId === payload.payment.id ||
            (payload.payment.transactionId ? r.transactionId === payload.payment.transactionId : false)),
      ) ??
      receipts.find(
        (r) =>
          r.paymentId === payload.payment.id ||
          (payload.payment.transactionId ? r.transactionId === payload.payment.transactionId : false),
      ) ??
      // Live DB refresh replaces temporary client payment/booking IDs with PostgreSQL UUIDs.
      receipts.find(
        (r) =>
          r.receiptStatus === "FINALIZED" &&
          r.bookingId === payload.booking.id &&
          r.transactionDate === payload.payment.date &&
          Math.abs(r.amountPaid - payload.payment.amount) < 0.01,
      ) ??
      (payload.booking.id.startsWith("bok-")
        ? receipts.find(
            (r) =>
              r.receiptStatus === "FINALIZED" &&
              r.customerId === payload.booking.customerId &&
              r.bookingDate === payload.booking.bookingDate &&
              r.material === payload.booking.material &&
              Math.abs(r.amountPaid - payload.payment.amount) < 0.01 &&
              !r.id.startsWith("rcp-"),
          ) ??
          receipts.find(
            (r) =>
              r.receiptStatus === "FINALIZED" &&
              r.customerId === payload.booking.customerId &&
              r.bookingDate === payload.booking.bookingDate &&
              r.material === payload.booking.material &&
              Math.abs(r.amountPaid - payload.payment.amount) < 0.01,
          )
        : undefined) ??
      receipts.find(
        (r) => r.receiptStatus === "FINALIZED" && r.bookingId === payload.booking.id,
      );
    return match ? { ...payload, receipt: match } : payload;
  }
  if (payload.kind === "booking") {
    const match =
      receipts.find((r) => r.bookingId === payload.booking.id && r.receiptStatus === "FINALIZED") ??
      receipts.find((r) => r.bookingId === payload.booking.id);
    return match ? { ...payload, receipt: match } : payload;
  }
  const bulkMatch =
    receipts.find(
      (r) =>
        r.receiptStatus === "FINALIZED" &&
        r.transactionDate === payload.bulkPayment.date &&
        payload.bulkPayment.allocations.some(
          (a) => a.bookingId === r.bookingId && Math.abs(a.amount - r.amountPaid) < 0.01,
        ),
    ) ??
    receipts.find(
      (r) =>
        r.receiptStatus === "FINALIZED" &&
        payload.bulkPayment.allocations.some((a) => a.bookingId === r.bookingId),
    );
  return bulkMatch ? { ...payload, receipt: bulkMatch } : payload;
}

export async function shareReceiptOnWhatsApp(receipt: TransactionReceipt): Promise<void> {
  const { whatsappUrl, message, hasCustomerMobile } = buildWhatsAppUrl(receipt);

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      const pdfBlob = buildReceiptPdfBlob(receipt);
      const pdfFile = new File([pdfBlob], `${receipt.transactionId}.pdf`, {
        type: "application/pdf",
      });
      if (
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [pdfFile] })
      ) {
        await navigator.share({
          title: `Receipt ${receipt.transactionId}`,
          text: message,
          files: [pdfFile],
        });
        toast.info("Opened system share sheet with PDF and verification link");
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      // Fall back cleanly to WhatsApp Click-to-Chat URL when native file share is unavailable.
    }
  }

  window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  toast.success(
    hasCustomerMobile
      ? `Prepared WhatsApp message for ${receipt.customerMobile} with verification link`
      : "Customer mobile missing — opened WhatsApp draft to pick recipient",
  );
}

function buildPlainTextReceipt(payload: ReceiptPayload): string {
  if (payload.kind === "receipt") {
    return buildWhatsAppMessage(payload.receipt);
  }
  const activeReceipt = resolveActiveReceipt(payload);
  if (activeReceipt) {
    return buildWhatsAppMessage(activeReceipt);
  }

  const { settings, customer } = payload;
  const header = [
    `*${settings.businessName}*`,
    settings.mobile ? `Ph: ${settings.mobile}` : "",
    settings.address || "",
    "--------------------------------",
  ].filter(Boolean);

  if (payload.kind === "booking") {
    const { booking } = payload;
    const paid = getPaidAmount(booking);
    const remaining = getRemainingAmount(booking);
    return [
      ...header,
      `LOAD INVOICE / RECEIPT (#${booking.id.toUpperCase()})`,
      `Date: ${formatDate(booking.bookingDate)}`,
      `Customer: ${customer?.name ?? "Customer"} (${customer?.mobile ?? "—"})`,
      `Village: ${customer?.village ?? "—"}`,
      `Material: ${booking.material}`,
      `Loads: ${booking.loads} x ${formatINR(booking.pricePerLoad)}`,
      `Total Amount: ${formatINR(booking.totalAmount)}`,
      `Amount Paid: ${formatINR(paid)}`,
      `Balance Due: ${formatINR(remaining)}`,
      `Delivery: ${booking.deliveryStatus} | Payment: ${getPaymentStatus(booking)}`,
      booking.remarks ? `Remarks: ${booking.remarks}` : "",
      "--------------------------------",
      "Thank you for your business!",
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (payload.kind === "payment") {
    const { payment, booking } = payload;
    const remaining = getRemainingAmount(booking);
    return [
      ...header,
      `PAYMENT RECEIPT (#${payment.id.toUpperCase()})`,
      `Payment Date: ${formatDate(payment.date)}`,
      `Customer: ${customer?.name ?? "Customer"} (${customer?.mobile ?? "—"})`,
      `Booking: #${booking.id.toUpperCase()} (${booking.material}, ${booking.loads} loads)`,
      `Amount Received: ${formatINR(payment.amount)}`,
      `Payment Mode: ${payment.mode}`,
      payment.notes ? `Notes: ${payment.notes}` : "",
      `Booking Balance Remaining: ${formatINR(remaining)}`,
      "--------------------------------",
      "Thank you for your payment!",
    ]
      .filter(Boolean)
      .join("\n");
  }

  const { bulkPayment, bookings } = payload;
  const bookingMap = new Map(bookings.map((b) => [b.id, b]));
  const allocLines = bulkPayment.allocations.map((a) => {
    const b = bookingMap.get(a.bookingId);
    return `- ${b ? `${formatDate(b.bookingDate)} (${b.material})` : a.bookingId}: ${formatINR(a.amount)}`;
  });

  return [
    ...header,
    `BULK SETTLEMENT RECEIPT (#${bulkPayment.id.toUpperCase()})`,
    `Date: ${formatDate(bulkPayment.date)}`,
    `Customer: ${customer?.name ?? "Customer"} (${customer?.mobile ?? "—"})`,
    `Total Received: ${formatINR(bulkPayment.amount)} (${bulkPayment.mode})`,
    bulkPayment.notes ? `Notes: ${bulkPayment.notes}` : "",
    "Allocations (Oldest-First):",
    ...allocLines,
    "--------------------------------",
    "Thank you for your payment!",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildPrintableHtml(payload: ReceiptPayload, textSummary: string): string {
  const activeReceipt = resolveActiveReceipt(payload);
  const title = activeReceipt
    ? `Receipt-${activeReceipt.transactionId}`
    : payload.kind === "receipt"
      ? `Receipt-${payload.receipt.transactionId}`
      : payload.kind === "booking"
        ? `Invoice-${payload.booking.id}`
        : payload.kind === "payment"
          ? `Receipt-${payload.payment.id}`
          : `Bulk-Receipt-${payload.bulkPayment.id}`;
  const escaped = textSummary
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  body { font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; padding: 32px; color: #0f172a; background: #f8fafc; }
  .box { max-width: 560px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 24px; }
  pre { white-space: pre-wrap; font-family: ui-monospace, SFMono-Regular, monospace; font-size: 13px; line-height: 1.6; margin: 0; }
</style>
</head>
<body>
  <div class="box"><pre>${escaped}</pre></div>
</body>
</html>`;
}

export function ReceiptDialog({
  open,
  onOpenChange,
  payload,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payload: ReceiptPayload | null;
}) {
  const printableRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      document.body.classList.add("receipt-print-active");
    } else {
      document.body.classList.remove("receipt-print-active");
    }
    return () => {
      document.body.classList.remove("receipt-print-active");
    };
  }, [open]);

  if (!payload) return null;

  const activeReceipt = resolveActiveReceipt(payload);

  const headerBusinessName =
    activeReceipt?.businessName ??
    (payload.kind === "receipt" ? payload.receipt.businessName : payload.settings.businessName);
  const headerOwnerName =
    activeReceipt?.ownerName ??
    (payload.kind === "receipt" ? payload.receipt.ownerName : payload.settings.ownerName);
  const headerMobile =
    activeReceipt?.businessMobile ??
    (payload.kind === "receipt" ? payload.receipt.businessMobile : payload.settings.mobile);
  const headerAddress =
    activeReceipt?.businessAddress ??
    (payload.kind === "receipt" ? payload.receipt.businessAddress : payload.settings.address);

  const customerName =
    activeReceipt?.customerName ??
    (payload.kind === "receipt" ? payload.receipt.customerName : payload.customer?.name) ??
    "Customer";
  const customerVillage =
    activeReceipt?.customerVillage ??
    (payload.kind === "receipt" ? payload.receipt.customerVillage : payload.customer?.village) ??
    "—";
  const customerMobile =
    activeReceipt?.customerMobile ??
    (payload.kind === "receipt" ? payload.receipt.customerMobile : payload.customer?.mobile) ??
    "—";

  const receiptTitle = activeReceipt
    ? `Transaction Receipt • ${activeReceipt.transactionId}`
    : payload.kind === "receipt"
      ? `Transaction Receipt`
      : payload.kind === "booking"
        ? "Load Booking Invoice & Receipt"
        : payload.kind === "payment"
          ? "Payment Receipt"
          : "Bulk Settlement Receipt";

  const receiptCode = activeReceipt
    ? activeReceipt.transactionId
    : payload.kind === "receipt"
      ? payload.receipt.transactionId
      : payload.kind === "booking"
        ? payload.booking.id.toUpperCase()
        : payload.kind === "payment"
          ? payload.payment.id.toUpperCase()
          : payload.bulkPayment.id.toUpperCase();

  const receiptDate = activeReceipt
    ? activeReceipt.transactionDate
    : payload.kind === "receipt"
      ? payload.receipt.transactionDate
      : payload.kind === "booking"
        ? payload.booking.bookingDate
        : payload.kind === "payment"
          ? payload.payment.date
          : payload.bulkPayment.date;

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextReceipt(payload));
      toast.success("Receipt summary copied — ready to paste in WhatsApp/SMS");
    } catch {
      toast.error("Could not copy receipt text");
    }
  };

  const handleDownload = () => {
    if (activeReceipt) {
      const filename = downloadReceiptPdf(activeReceipt);
      toast.success(`Downloaded signed PDF: ${filename}`);
      return;
    }
    const html = buildPrintableHtml(payload, buildPlainTextReceipt(payload));
    const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `receipt-${receiptCode.toLowerCase()}.html`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded receipt-${receiptCode.toLowerCase()}.html`);
  };

  const handlePrint = () => {
    const node = printableRef.current;
    if (!node) {
      window.print();
      return;
    }
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument;
    const win = iframe.contentWindow;
    if (!doc || !win) {
      iframe.remove();
      window.print();
      return;
    }

    const headStyles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map((el) => el.outerHTML)
      .join("\n");

    doc.open();
    doc.write(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Receipt-${receiptCode}</title>
${headStyles}
<style>
  @page { margin: 12mm; }
  html, body { background: #ffffff !important; color: #0f172a !important; margin: 0; padding: 12px; overflow: visible !important; height: auto !important; }
</style>
</head>
<body>${node.outerHTML}</body>
</html>`);
    doc.close();

    const runPrint = () => {
      win.focus();
      win.print();
      window.setTimeout(() => {
        iframe.remove();
      }, 1000);
    };

    const links = Array.from(doc.querySelectorAll('link[rel="stylesheet"]'));
    if (links.length === 0) {
      window.setTimeout(runPrint, 80);
    } else {
      let remaining = links.length;
      let printed = false;
      const done = () => {
        if (printed) return;
        remaining -= 1;
        if (remaining <= 0) {
          printed = true;
          window.setTimeout(runPrint, 40);
        }
      };
      links.forEach((link) => {
        link.addEventListener("load", done, { once: true });
        link.addEventListener("error", done, { once: true });
      });
      window.setTimeout(() => {
        if (!printed) {
          printed = true;
          runPrint();
        }
      }, 600);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="no-print pb-1">
          <DialogTitle className="flex items-center gap-2 text-base">
            <ReceiptText className="size-5 text-amber-600" />
            {receiptTitle}
          </DialogTitle>
        </DialogHeader>

        {/* Printable Receipt Body */}
        <div
          ref={printableRef}
          data-printable-receipt
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xs sm:p-6"
        >
          {/* Business Header */}
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white">
                <Tractor className="size-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">{headerBusinessName}</h2>
                {headerOwnerName && (
                  <p className="text-xs text-slate-600">Owner: {headerOwnerName}</p>
                )}
                {headerMobile && <p className="text-xs text-slate-600">Ph: {headerMobile}</p>}
                {headerAddress && (
                  <p className="max-w-xs text-[11px] text-slate-500">{headerAddress}</p>
                )}
              </div>
            </div>
            <div className="text-left sm:text-right">
              <p className="font-mono text-xs font-bold tracking-tight text-slate-900">
                {activeReceipt ? activeReceipt.transactionId : `#${receiptCode}`}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Date: {formatDate(receiptDate)}
                {activeReceipt ? ` • Load ${activeReceipt.loadCode}` : ""}
              </p>
              {activeReceipt?.receiptStatus === "CANCELLED" && (
                <p className="mt-0.5 text-[11px] font-semibold text-rose-600">CANCELLED</p>
              )}
            </div>
          </div>

          {/* Customer Info */}
          <div className="grid gap-2 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Billed / Received From
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">{customerName}</p>
              <p className="text-slate-600">{customerVillage}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Customer Mobile
              </p>
              <p className="mt-0.5 font-mono text-sm font-medium text-slate-800">
                {customerMobile}
              </p>
              {activeReceipt?.vehicleInfo && (
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Vehicle: {activeReceipt.vehicleInfo}
                </p>
              )}
            </div>
          </div>

          {/* Canonical Immutable Receipt Details (when payload.kind === "receipt") */}
          {payload.kind === "receipt" && (
            <div className="space-y-3">
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Material</th>
                      <th className="px-3 py-2 text-right font-semibold">Loads</th>
                      <th className="px-3 py-2 text-right font-semibold">Rate / Load</th>
                      <th className="px-3 py-2 text-right font-semibold">Booking Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {payload.receipt.material} ({payload.receipt.loadCode})
                      </td>
                      <td className="px-3 py-2.5 text-right">{payload.receipt.loads}</td>
                      <td className="px-3 py-2.5 text-right">
                        {formatINR(payload.receipt.pricePerLoad)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold">
                        {formatINR(payload.receipt.totalAmount)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Booking Total
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {formatINR(payload.receipt.totalAmount)}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Paid ({payload.receipt.paymentMode})
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-700">
                    {formatINR(payload.receipt.amountPaid)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Balance Due
                  </p>
                  <p
                    className={`mt-0.5 text-sm font-bold ${
                      payload.receipt.balanceAmount > 0 ? "text-rose-700" : "text-emerald-700"
                    }`}
                  >
                    {formatINR(payload.receipt.balanceAmount)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Receipt Specific Details for booking/payment/bulk */}
          {payload.kind === "booking" && (
            <div className="space-y-4">
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Material</th>
                      <th className="px-3 py-2 text-right font-semibold">Loads</th>
                      <th className="px-3 py-2 text-right font-semibold">Rate / Load</th>
                      <th className="px-3 py-2 text-right font-semibold">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900">{payload.booking.material}</p>
                        {payload.booking.remarks && (
                          <p className="text-[11px] text-slate-500">{payload.booking.remarks}</p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">{payload.booking.loads}</td>
                      <td className="px-3 py-2.5 text-right">
                        {formatINR(payload.booking.pricePerLoad)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold">
                        {formatINR(payload.booking.totalAmount)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {payload.booking.payments.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Payments Applied
                  </p>
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-xs">
                    {payload.booking.payments.map((p) => (
                      <div key={p.id} className="flex items-center justify-between px-3 py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{formatDate(p.date)}</span>
                          <PaymentModeBadge mode={p.mode} />
                          <span className="text-slate-500">{p.notes || "Payment"}</span>
                          {p.transactionId && (
                            <span className="font-mono text-[10px] text-slate-400">
                              {p.transactionId}
                            </span>
                          )}
                        </div>
                        <span className="font-semibold text-emerald-700">
                          {formatINR(p.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Total Amount
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {formatINR(payload.booking.totalAmount)}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Paid Amount
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-700">
                    {formatINR(getPaidAmount(payload.booking))}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Balance Due
                  </p>
                  <p
                    className={`mt-0.5 text-sm font-bold ${
                      getRemainingAmount(payload.booking) > 0 ? "text-rose-700" : "text-emerald-700"
                    }`}
                  >
                    {formatINR(getRemainingAmount(payload.booking))}
                  </p>
                </div>
              </div>
            </div>
          )}

          {payload.kind === "payment" && (
            <div className="space-y-3">
              <div className="space-y-2 rounded-lg border border-slate-200 p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Against Booking</span>
                  <span className="font-semibold">
                    {activeReceipt?.loadCode ?? `#${payload.booking.id.slice(0, 8).toUpperCase()}`} •{" "}
                    {payload.booking.material} ({payload.booking.loads} loads)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Booking Total</span>
                  <span>{formatINR(payload.booking.totalAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Notes</span>
                  <span>{payload.payment.notes || "—"}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 font-semibold">
                  <span>Remaining Balance on Booking</span>
                  <span
                    className={
                      getRemainingAmount(payload.booking) > 0 ? "text-rose-700" : "text-emerald-700"
                    }
                  >
                    {formatINR(getRemainingAmount(payload.booking))}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                <div>
                  <p className="text-xs font-medium text-emerald-800">Amount Received</p>
                  <p className="text-2xl font-bold text-emerald-900">
                    {formatINR(payload.payment.amount)}
                  </p>
                </div>
                <div className="text-right">
                  <PaymentModeBadge mode={payload.payment.mode} />
                  <p className="mt-1 text-[11px] text-emerald-800">
                    {payload.payment.source === "bulk" ? "Bulk Allocation" : "Direct Payment"}
                  </p>
                </div>
              </div>
            </div>
          )}

          {payload.kind === "bulk" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                <div>
                  <p className="text-xs font-medium text-emerald-800">Bulk Settlement Received</p>
                  <p className="text-2xl font-bold text-emerald-900">
                    {formatINR(payload.bulkPayment.amount)}
                  </p>
                </div>
                <div className="text-right">
                  <PaymentModeBadge mode={payload.bulkPayment.mode} />
                  <p className="mt-1 text-[11px] text-emerald-800">Oldest-First Allocation</p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Booking</th>
                      <th className="px-3 py-2 font-semibold">Material</th>
                      <th className="px-3 py-2 text-right font-semibold">Allocated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payload.bulkPayment.allocations.map((alloc) => {
                      const target = payload.bookings.find((b) => b.id === alloc.bookingId);
                      return (
                        <tr key={alloc.bookingId}>
                          <td className="px-3 py-2 font-mono">
                            #{alloc.bookingId.toUpperCase()}
                            {target ? ` (${formatDate(target.bookingDate)})` : " (Archived)"}
                          </td>
                          <td className="px-3 py-2">{target?.material ?? "—"}</td>
                          <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                            {formatINR(alloc.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {payload.bulkPayment.notes && (
                <p className="text-xs text-slate-600">
                  <span className="font-semibold">Notes:</span> {payload.bulkPayment.notes}
                </p>
              )}
            </div>
          )}

          {/* Bottom Footer + Scannable QR Code */}
          <div className="flex flex-col-reverse items-center justify-between gap-4 border-t border-dashed border-slate-300 pt-4 sm:flex-row sm:items-end">
            <div className="space-y-1 text-center text-[11px] text-slate-500 sm:text-left">
              <p className="font-medium text-slate-700">Generated by {headerBusinessName}</p>
              <p>Authorized Signatory</p>
              {activeReceipt && activeReceipt.amendments.length > 0 && (
                <div className="pt-1">
                  {activeReceipt.amendments.map((amd) => (
                    <p key={amd.id} className="text-[10px] text-slate-500">
                      Note ({amd.amendedByName}): {amd.reason}
                    </p>
                  ))}
                </div>
              )}
            </div>
            {activeReceipt && (
              <div className="flex flex-col items-center rounded-lg border border-slate-200 bg-white p-2">
                <QrCodeSvg value={buildReceiptQrPayload(activeReceipt)} size={168} />
                <span className="mt-1 font-mono text-[10px] font-bold text-slate-900">
                  {activeReceipt.transactionId}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="no-print flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleCopyText}>
              <Copy className="mr-1.5 size-4" />
              Copy
            </Button>
            {activeReceipt && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                  onClick={() => void shareReceiptOnWhatsApp(activeReceipt)}
                >
                  <MessageCircle className="mr-1.5 size-4" />
                  WhatsApp
                </Button>
                <Button type="button" variant="outline" size="sm" asChild>
                  <Link
                    to="/verify/$transactionId"
                    params={{ transactionId: activeReceipt.transactionId }}
                    search={{ token: activeReceipt.verificationToken }}
                  >
                    <ShieldCheck className="mr-1.5 size-4" />
                    Verify
                  </Link>
                </Button>
              </>
            )}
            <Button type="button" variant="outline" size="sm" onClick={handleDownload}>
              <Download className="mr-1.5 size-4" />
              {activeReceipt ? "PDF" : "Save"}
            </Button>
            <Button type="button" size="sm" onClick={handlePrint}>
              <Printer className="mr-1.5 size-4" />
              Print
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
