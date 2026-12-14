import { Badge } from "@/components/ui/badge";
import type {
  BusinessStatus,
  DeliveryStatus,
  ExpenseType,
  PaymentMode,
  PaymentStatus,
} from "@/lib/tractor/types";

export function BusinessStatusBadge({ status }: { status: BusinessStatus }) {
  if (status === "ACTIVE") {
    return (
      <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
        Active
      </Badge>
    );
  }
  return (
    <Badge className="border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-100">
      Inactive
    </Badge>
  );
}

export function DeliveryStatusBadge({ status }: { status: DeliveryStatus }) {
  if (status === "COMPLETED") {
    return (
      <Badge className="h-6 rounded-full border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50">
        Completed
      </Badge>
    );
  }
  return (
    <Badge className="h-6 rounded-full border-amber-200 bg-amber-50 px-2.5 text-[11px] font-medium text-amber-700 hover:bg-amber-50">
      Pending
    </Badge>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  if (status === "PAID") {
    return (
      <Badge className="h-6 rounded-full border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50">
        Paid
      </Badge>
    );
  }
  if (status === "PARTIAL") {
    return (
      <Badge className="h-6 rounded-full border-orange-200 bg-orange-50 px-2.5 text-[11px] font-medium text-orange-700 hover:bg-orange-50">
        Partial
      </Badge>
    );
  }
  return (
    <Badge className="h-6 rounded-full border-rose-200 bg-rose-50 px-2.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50">
      Unpaid
    </Badge>
  );
}

export function PaymentModeBadge({ mode }: { mode: PaymentMode }) {
  const labels: Record<PaymentMode, string> = {
    CASH: "Cash",
    UPI: "UPI",
    BANK: "Bank",
  };
  return (
    <Badge variant="outline" className="font-medium">
      {labels[mode]}
    </Badge>
  );
}

const EXPENSE_LABELS: Record<string, string> = {
  DIESEL: "Diesel",
  REPAIR: "Repair",
  DRIVER_SALARY: "Driver Salary",
  MAINTENANCE: "Maintenance",
  SPARE_PARTS: "Spare Parts",
  OTHER: "Other",
};

export function formatExpenseType(type: ExpenseType): string {
  const known = EXPENSE_LABELS[type];
  if (known) return known;
  return type
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export function ExpenseTypeBadge({ type }: { type: ExpenseType }) {
  const styles: Record<string, string> = {
    DIESEL: "border-orange-200 bg-orange-50 text-orange-700",
    REPAIR: "border-rose-200 bg-rose-50 text-rose-700",
    DRIVER_SALARY: "border-blue-200 bg-blue-50 text-blue-700",
    MAINTENANCE: "border-teal-200 bg-teal-50 text-teal-700",
    SPARE_PARTS: "border-purple-200 bg-purple-50 text-purple-700",
    OTHER: "border-slate-200 bg-slate-50 text-slate-700",
  };
  const badgeClass = styles[type] ?? "border-indigo-200 bg-indigo-50 text-indigo-700";
  return <Badge className={`${badgeClass} hover:opacity-95`}>{formatExpenseType(type)}</Badge>;
}
