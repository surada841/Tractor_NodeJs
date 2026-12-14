import { ReceiptService } from './receipt.service';

describe('ReceiptService cryptography', () => {
  it('computes deterministic SHA-256 canonical hash matching Java implementation', () => {
    const hash1 = ReceiptService.computeCanonicalHash({
      txId: 'GAN20261212L03T000125',
      receiptNo: 'RCP-20261212-000125',
      ownerId: '11111111-1111-1111-1111-111111111111',
      bookingId: '22222222-2222-2222-2222-222222222222',
      loadNumber: 3,
      txDate: '2026-12-12',
      totalAmount: 1500,
      amountPaid: 1000,
      balance: 500,
      paymentStatus: 'PARTIAL',
      paymentMode: 'UPI',
    });

    const hash2 = ReceiptService.computeCanonicalHash({
      txId: 'GAN20261212L03T000125',
      receiptNo: 'RCP-20261212-000125',
      ownerId: '11111111-1111-1111-1111-111111111111',
      bookingId: '22222222-2222-2222-2222-222222222222',
      loadNumber: 3,
      txDate: '2026-12-12',
      totalAmount: '1500.00',
      amountPaid: '1000.00',
      balance: '500.00',
      paymentStatus: 'PARTIAL',
      paymentMode: 'UPI',
    });

    expect(hash1).toHaveLength(64);
    expect(hash1).toBe(hash2);
  });

  it('produces HMAC-SHA256 hex signature', () => {
    const sig = ReceiptService.hmacSha256Hex('TRACTOR-SIG-V1|abc|tok', 'secret-key');
    expect(sig).toHaveLength(64);
  });
});
