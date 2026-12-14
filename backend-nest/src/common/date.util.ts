import Decimal from 'decimal.js';

/**
 * Returns today's YYYY-MM-DD date string in the configured business timezone (default Asia/Kolkata).
 */
export function todayDateString(timeZone = process.env.APP_BUSINESS_TIMEZONE || 'Asia/Kolkata'): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

/**
 * Parses a YYYY-MM-DD string into a UTC midnight Date object for Prisma @db.Date columns.
 */
export function parseDateOnly(value: string | Date): Date {
  if (value instanceof Date) {
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!m) {
    throw new Error(`Invalid date string: ${value}`);
  }
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

/**
 * Formats a Prisma @db.Date (or Date) as YYYY-MM-DD.
 */
export function formatDateOnly(date: Date | string): string {
  if (typeof date === 'string') {
    return date.slice(0, 10);
  }
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysDateOnly(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function daysBetweenDateOnly(start: Date, end: Date): number {
  const msPerDay = 86_400_000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

export function toDecimal(value: Decimal.Value | { toString(): string } | null | undefined): Decimal {
  if (value === null || value === undefined) return new Decimal(0);
  return new Decimal(value.toString());
}

export function toMoneyNumber(value: Decimal.Value | { toString(): string } | null | undefined): number {
  return Number(toDecimal(value).toFixed(2));
}
