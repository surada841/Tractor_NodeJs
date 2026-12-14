import Decimal from 'decimal.js';
import { ApiException } from '../common/api.exception';
import { BulkAllocationService } from './bulk-allocation.service';

describe('BulkAllocationService', () => {
  const service = new BulkAllocationService();

  it('allocates UNPAID bookings before PARTIAL bookings, oldest first', () => {
    const bookings = [
      { id: 'b-partial-old', bookingDate: '2026-01-01', totalAmount: 1000 },
      { id: 'b-unpaid-new', bookingDate: '2026-01-05', totalAmount: 500 },
      { id: 'b-unpaid-old', bookingDate: '2026-01-02', totalAmount: 700 },
    ];
    const paidMap = new Map<string, Decimal>([
      ['b-partial-old', new Decimal(400)], // remaining 600
      ['b-unpaid-new', new Decimal(0)],    // remaining 500
      ['b-unpaid-old', new Decimal(0)],    // remaining 700
    ]);

    const result = service.calculate(1300, bookings, paidMap);
    expect(result).toHaveLength(3);
    expect(result[0].bookingId).toBe('b-unpaid-old');
    expect(result[0].amount.toFixed(2)).toBe('700.00');
    expect(result[1].bookingId).toBe('b-unpaid-new');
    expect(result[1].amount.toFixed(2)).toBe('500.00');
    expect(result[2].bookingId).toBe('b-partial-old');
    expect(result[2].amount.toFixed(2)).toBe('100.00');
    expect(result[2].alreadyPaidBefore.toFixed(2)).toBe('400.00');
  });

  it('rejects bulk payment exceeding total outstanding balance', () => {
    const bookings = [{ id: 'b1', bookingDate: '2026-01-01', totalAmount: 500 }];
    const paidMap = new Map<string, Decimal>([['b1', new Decimal(200)]]);
    expect(() => service.calculate(350, bookings, paidMap)).toThrow(ApiException);
  });

  it('rejects zero or negative bulk payment', () => {
    expect(() => service.calculate(0, [], new Map())).toThrow(ApiException);
  });
});
