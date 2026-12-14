import { getPaidAmount, getPaymentStatus, getRemainingAmount } from "./finance";
import { todayISO } from "./format";
import type { TractorData } from "./types";

const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (str.length > 0 && FORMULA_PREFIXES.includes(str[0]!)) {
    str = `'${str}`;
  }
  if (str.includes('"') || str.includes(",") || str.includes("\n") || str.includes("\r")) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function buildCsvContent(rows: Array<Array<unknown>>): string {
  return rows.map((row) => row.map(sanitizeCsvCell).join(",")).join("\n");
}

export function downloadCsv(filename: string, rows: Array<Array<unknown>>): void {
  const csv = "\uFEFF" + buildCsvContent(rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportAllOwnerDataCsv(data: TractorData): string {
  const customerMap = new Map(data.customers.map((c) => [c.id, c]));
  const rows: Array<Array<unknown>> = [
    ["TRACTOR EXPO - FULL BUSINESS DATA EXPORT"],
    ["Exported Date", todayISO()],
    ["Business Name", data.settings.businessName],
    ["Owner Name", data.settings.ownerName],
    ["Mobile", data.settings.mobile],
    ["Email", data.settings.email],
    ["Address", data.settings.address],
    ["Currency", data.settings.currency],
    [],
    ["CUSTOMERS"],
    ["Customer ID", "Name", "Mobile", "Village", "Created At"],
    ...data.customers.map((c) => [c.id, c.name, c.mobile, c.village, c.createdAt]),
    [],
    ["MASTER_LOAD_TYPES"],
    ["Load Type ID", "Name", "Active"],
    ...(data.customLoadTypes ?? []).map((t) => [t.id, t.name, t.isActive]),
    [],
    ["MASTER_EXPENSE_CATEGORIES"],
    ["Category ID", "Name", "Active"],
    ...(data.customExpenseCategories ?? []).map((c) => [c.id, c.name, c.isActive]),
    [],
    ["BOOKINGS"],
    [
      "Booking ID",
      "Booking Date",
      "Customer Name",
      "Customer Mobile",
      "Village",
      "Material",
      "Loads",
      "Price Per Load",
      "Total Amount",
      "Paid Amount",
      "Remaining Amount",
      "Delivery Status",
      "Payment Status",
      "Remarks",
    ],
    ...data.bookings.map((b) => {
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
    [],
    ["PAYMENTS"],
    ["Payment ID", "Booking ID", "Customer Name", "Date", "Amount", "Mode", "Source", "Notes"],
    ...data.bookings.flatMap((b) => {
      const c = customerMap.get(b.customerId);
      return b.payments.map((p) => [
        p.id,
        b.id,
        c?.name ?? "Unknown",
        p.date,
        p.amount,
        p.mode,
        p.source,
        p.notes,
      ]);
    }),
    [],
    ["BULK_PAYMENTS"],
    ["Bulk Payment ID", "Customer Name", "Date", "Amount", "Mode", "Notes", "Allocations"],
    ...data.bulkPayments.map((bp) => [
      bp.id,
      customerMap.get(bp.customerId)?.name ?? "Unknown",
      bp.date,
      bp.amount,
      bp.mode,
      bp.notes,
      bp.allocations.map((a) => `${a.bookingId}:${a.amount}`).join(" | "),
    ]),
    [],
    ["TRANSACTION_RECEIPTS"],
    [
      "Transaction ID",
      "Receipt Number",
      "Transaction Date",
      "Load",
      "Customer",
      "Total Amount",
      "Amount Paid",
      "Balance",
      "Payment Status",
      "Payment Mode",
      "Receipt Status",
      "Verification URL",
    ],
    ...(data.transactionReceipts ?? []).map((r) => [
      r.transactionId,
      r.receiptNumber,
      r.transactionDate,
      r.loadCode,
      r.customerName,
      r.totalAmount,
      r.amountPaid,
      r.balanceAmount,
      r.paymentStatus,
      r.paymentMode,
      r.receiptStatus,
      r.receiptVerificationUrl,
    ]),
    [],
    ["VEHICLE_EXPENSES"],
    ["Expense ID", "Date", "Category", "Amount", "Description"],
    ...data.expenses.map((e) => [e.id, e.date, e.type, e.amount, e.description]),
  ];

  const filename = `tractor-all-data-${todayISO()}.csv`;
  downloadCsv(filename, rows);
  return filename;
}
