import { Injectable } from '@nestjs/common';
import Decimal from 'decimal.js';
import { ApiException } from '../common/api.exception';
import { formatDateOnly, toDecimal } from '../common/date.util';

export interface AllocatableBooking {
  id: string;
  bookingDate: Date | string;
  totalAmount: Decimal.Value;
}

export interface AllocationItem {
  bookingId: string;
  amount: Decimal;
  alreadyPaidBefore: Decimal;
}

@Injectable()
export class BulkAllocationService {
  /**
   * Deterministic bulk payment allocator:
   * UNPAID bookings first, then PARTIAL bookings, ordered by oldest bookingDate then bookingId.
   */
  calculate(
    amountValue: Decimal.Value,
    bookings: AllocatableBooking[],
    paidMap: Map<string, Decimal>,
  ): AllocationItem[] {
    const amount = toDecimal(amountValue);
    if (amount.lte(0)) {
      throw ApiException.unprocessable('Bulk payment amount must be greater than zero.');
    }

    const unpaid: AllocatableBooking[] = [];
    const partial: AllocatableBooking[] = [];
    let totalRemaining = new Decimal(0);

    for (const b of bookings) {
      const paid = paidMap.get(b.id) ?? new Decimal(0);
      const rem = toDecimal(b.totalAmount).minus(paid);
      if (rem.lte(0)) continue;
      totalRemaining = totalRemaining.plus(rem);
      if (paid.eq(0)) {
        unpaid.push(b);
      } else {
        partial.push(b);
      }
    }

    if (amount.gt(totalRemaining)) {
      throw ApiException.unprocessable(
        `Bulk payment cannot exceed customer total outstanding balance (${totalRemaining.toFixed(2)}).`,
      );
    }

    const oldestFirst = (a: AllocatableBooking, b: AllocatableBooking) => {
      const da = formatDateOnly(a.bookingDate);
      const db = formatDateOnly(b.bookingDate);
      if (da !== db) return da < db ? -1 : 1;
      return a.id.localeCompare(b.id);
    };

    unpaid.sort(oldestFirst);
    partial.sort(oldestFirst);
    const ordered = [...unpaid, ...partial];

    const result: AllocationItem[] = [];
    let left = amount;
    for (const b of ordered) {
      if (left.lte(0)) break;
      const paid = paidMap.get(b.id) ?? new Decimal(0);
      const rem = toDecimal(b.totalAmount).minus(paid);
      const take = Decimal.min(left, rem);
      result.push({ bookingId: b.id, amount: take, alreadyPaidBefore: paid });
      left = left.minus(take);
    }
    return result;
  }
}
