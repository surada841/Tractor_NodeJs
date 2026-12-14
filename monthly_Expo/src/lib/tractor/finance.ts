import type {
  Booking,
  BulkPayment,
  MonthlyReport,
  Payment,
  PaymentStatus,
  RegisteredBusiness,
  TractorData,
} from "./types";

export function getPaidAmount(booking: Booking): number {
  return booking.payments.reduce((total, payment) => total + payment.amount, 0);
}

export function getRemainingAmount(booking: Booking): number {
  return Math.max(0, booking.totalAmount - getPaidAmount(booking));
}

export function getPaymentStatus(booking: Booking): PaymentStatus {
  const paid = getPaidAmount(booking);
  const remaining = getRemainingAmount(booking);
  if (remaining === 0) return "PAID";
  if (paid > 0) return "PARTIAL";
  return "UNPAID";
}

export function getCustomerTotals(bookings: Booking[]) {
  return bookings.reduce(
    (totals, booking) => ({
      total: totals.total + booking.totalAmount,
      paid: totals.paid + getPaidAmount(booking),
      remaining: totals.remaining + getRemainingAmount(booking),
    }),
    { total: 0, paid: 0, remaining: 0 },
  );
}

export function calculateBulkAllocation(
  amount: number,
  bookings: Booking[],
): Array<{ bookingId: string; amount: number }> {
  if (!Number.isFinite(amount) || amount <= 0)
    throw new Error("Enter a payment amount above zero.");

  const openBookings = bookings
    .map((booking) => ({
      booking,
      remaining: getRemainingAmount(booking),
      status: getPaymentStatus(booking),
    }))
    .filter(({ remaining }) => remaining > 0)
    .sort((a, b) => {
      const priority = (status: PaymentStatus) => (status === "UNPAID" ? 0 : 1);
      return (
        priority(a.status) - priority(b.status) ||
        a.booking.bookingDate.localeCompare(b.booking.bookingDate) ||
        a.booking.id.localeCompare(b.booking.id)
      );
    });

  const totalOutstanding = openBookings.reduce((sum, item) => sum + item.remaining, 0);
  if (amount > totalOutstanding)
    throw new Error("Payment cannot exceed the customer's outstanding balance.");

  let unallocated = amount;
  const allocations: Array<{ bookingId: string; amount: number }> = [];
  for (const { booking, remaining } of openBookings) {
    if (unallocated <= 0) break;
    const allocation = Math.min(unallocated, remaining);
    allocations.push({ bookingId: booking.id, amount: allocation });
    unallocated -= allocation;
  }
  return allocations;
}

export function getMonthlyReport(data: TractorData, month: string): MonthlyReport {
  const monthBookings = data.bookings.filter(
    (booking) => booking.bookingDate.slice(0, 7) === month,
  );
  const collected = data.bookings
    .flatMap((booking) => booking.payments)
    .filter((payment) => payment.date.slice(0, 7) === month)
    .reduce((sum, payment) => sum + payment.amount, 0);
  const expenses = data.expenses
    .filter((expense) => expense.date.slice(0, 7) === month)
    .reduce((sum, expense) => sum + expense.amount, 0);
  const deliveredLoads = monthBookings
    .filter((booking) => booking.deliveryStatus === "COMPLETED")
    .reduce((sum, booking) => sum + booking.loads, 0);

  return {
    month,
    deliveredLoads,
    billed: monthBookings.reduce((sum, booking) => sum + booking.totalAmount, 0),
    collected,
    expenses,
    netProfit: collected - expenses,
    outstanding: monthBookings.reduce((sum, booking) => sum + getRemainingAmount(booking), 0),
  };
}

export function getMonthlySeries(data: TractorData, monthCount = 6) {
  const now = new Date();
  return Array.from({ length: monthCount }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (monthCount - index - 1), 1);
    const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const report = getMonthlyReport(data, month);
    return {
      month: date.toLocaleDateString("en-IN", { month: "short" }),
      income: report.collected,
      expenses: report.expenses,
    };
  });
}

export function getExpenseBreakdown(data: TractorData) {
  const totals = new Map<string, number>();
  for (const expense of data.expenses) {
    totals.set(expense.type, (totals.get(expense.type) ?? 0) + expense.amount);
  }
  return [...totals].map(([name, value]) => ({ name, value }));
}

export function getAllBulkPayments(data: TractorData): BulkPayment[] {
  return [...data.bulkPayments].sort((a, b) => b.date.localeCompare(a.date));
}

export interface BusinessFinancialSummary {
  customerCount: number;
  bookingCount: number;
  completedDeliveries: number;
  pendingDeliveries: number;
  totalLoads: number;
  totalBilled: number;
  totalCollected: number;
  totalExpenses: number;
  netProfit: number;
  outstandingReceivables: number;
}

export function getBusinessSummary(
  data: TractorData,
  filters?: { month?: string; year?: string },
): BusinessFinancialSummary {
  const monthFilter = filters?.month && filters.month !== "ALL" ? filters.month : null;
  const yearFilter = filters?.year && filters.year !== "ALL" ? filters.year : null;

  const matchesDate = (dateStr: string) => {
    if (monthFilter) return dateStr.slice(0, 7) === monthFilter;
    if (yearFilter) return dateStr.slice(0, 4) === yearFilter;
    return true;
  };

  const bookings = data.bookings.filter((b) => matchesDate(b.bookingDate));
  const expenses = data.expenses.filter((e) => matchesDate(e.date));
  const collected = data.bookings
    .flatMap((b) => b.payments)
    .filter((p) => matchesDate(p.date))
    .reduce((sum, p) => sum + p.amount, 0);

  const totalBilled = bookings.reduce((sum, b) => sum + b.totalAmount, 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const outstandingReceivables = bookings.reduce((sum, b) => sum + getRemainingAmount(b), 0);

  return {
    customerCount: data.customers.length,
    bookingCount: bookings.length,
    completedDeliveries: bookings.filter((b) => b.deliveryStatus === "COMPLETED").length,
    pendingDeliveries: bookings.filter((b) => b.deliveryStatus === "PENDING").length,
    totalLoads: bookings.reduce((sum, b) => sum + b.loads, 0),
    totalBilled,
    totalCollected: collected,
    totalExpenses,
    netProfit: collected - totalExpenses,
    outstandingReceivables,
  };
}

export function getPlatformMonthlySeries(businesses: RegisteredBusiness[], monthCount = 6) {
  const now = new Date();
  return Array.from({ length: monthCount }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (monthCount - index - 1), 1);
    const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    let income = 0;
    let expenses = 0;
    for (const biz of businesses) {
      const report = getMonthlyReport(biz.data, month);
      income += report.collected;
      expenses += report.expenses;
    }
    return {
      month: date.toLocaleDateString("en-IN", { month: "short" }),
      income,
      expenses,
    };
  });
}

export function getPlatformRegistrationGrowth(businesses: RegisteredBusiness[], monthCount = 6) {
  const now = new Date();
  return Array.from({ length: monthCount }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (monthCount - index - 1), 1);
    const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const newBusinesses = businesses.filter((b) => b.registeredAt.slice(0, 7) === month).length;
    const totalBusinesses = businesses.filter((b) => b.registeredAt.slice(0, 7) <= month).length;
    return {
      month: date.toLocaleDateString("en-IN", { month: "short" }),
      newBusinesses,
      totalBusinesses,
    };
  });
}

export function getPlatformExpenseBreakdown(businesses: RegisteredBusiness[]) {
  const totals = new Map<string, number>();
  for (const biz of businesses) {
    for (const expense of biz.data.expenses) {
      totals.set(expense.type, (totals.get(expense.type) ?? 0) + expense.amount);
    }
  }
  return [...totals].map(([name, value]) => ({ name, value }));
}

export interface BusinessPaymentEntry {
  payment: Payment;
  bookingId: string;
  customerId: string;
  customerName: string;
  material: Booking["material"];
}

export function getBusinessPaymentEntries(data: TractorData): BusinessPaymentEntry[] {
  const customerMap = new Map(data.customers.map((c) => [c.id, c.name]));
  return data.bookings
    .flatMap((booking) =>
      booking.payments.map((payment) => ({
        payment,
        bookingId: booking.id,
        customerId: booking.customerId,
        customerName: customerMap.get(booking.customerId) ?? "Unknown",
        material: booking.material,
      })),
    )
    .sort((a, b) => b.payment.date.localeCompare(a.payment.date));
}
