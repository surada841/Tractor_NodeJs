const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(amount: number): string {
  return inrFormatter.format(Number.isFinite(amount) ? amount : 0);
}

export function formatDate(date: string): string {
  if (!date) return "—";
  const parsed = new Date(`${date.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

export function monthLabel(month: string): string {
  const [year, value] = month.split("-");
  if (!year || !value) return month;
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(
    new Date(Number(year), Number(value) - 1, 1),
  );
}

export function todayISO(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * Returns non-negative calendar days remaining from `referenceDate` (default today)
 * until `expiresAt` (`YYYY-MM-DD`). Returns `0` when expiring today or already expired.
 */
export function daysRemainingUntil(expiresAt: string, referenceDate = todayISO()): number {
  if (!expiresAt) return 0;
  const endMs = Date.parse(`${expiresAt.slice(0, 10)}T00:00:00Z`);
  const refMs = Date.parse(`${referenceDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(endMs) || Number.isNaN(refMs)) return 0;
  return Math.max(0, Math.round((endMs - refMs) / 86_400_000));
}
