import {
  buildReceiptNumber,
  buildTransactionId,
  extractOwnerPrefix,
  formatLoadCode,
} from './transaction-id-generator';

describe('TransactionIdGenerator', () => {
  it('extracts 3-letter uppercase owner prefix', () => {
    expect(extractOwnerPrefix('Ganesh')).toBe('GAN');
    expect(extractOwnerPrefix('S. K.')).toBe('SKO');
    expect(extractOwnerPrefix('')).toBe('OWN');
    expect(extractOwnerPrefix(null)).toBe('OWN');
  });

  it('formats load code with zero padding', () => {
    expect(formatLoadCode(3)).toBe('L03');
    expect(formatLoadCode(12)).toBe('L12');
  });

  it('builds deterministic transaction ID and receipt number', () => {
    expect(buildTransactionId('Ganesh', '2026-12-12', 3, 125)).toBe('GAN20261212L03T000125');
    expect(buildReceiptNumber('2026-12-12', 125)).toBe('RCP-20261212-000125');
  });
});
