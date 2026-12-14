import { Prisma } from '@prisma/client';
import { formatDateOnly } from '../common/date.util';

export function extractOwnerPrefix(ownerName: string | null | undefined): string {
  if (!ownerName) return 'OWN';
  const letters = ownerName.replace(/[^A-Za-z]/g, '').toUpperCase();
  if (!letters) return 'OWN';
  if (letters.length >= 3) return letters.slice(0, 3);
  return `${letters}OWN`.slice(0, 3);
}

export function formatLoadCode(loadNumber: number): string {
  return `L${String(Math.max(1, loadNumber)).padStart(2, '0')}`;
}

export function buildTransactionId(
  ownerName: string | null | undefined,
  date: Date | string,
  loadNumber: number,
  sequenceNumber: number | bigint,
): string {
  const prefix = extractOwnerPrefix(ownerName);
  const ymd = formatDateOnly(date).replace(/-/g, '');
  const loadPart = formatLoadCode(loadNumber);
  const txPart = `T${String(sequenceNumber).padStart(6, '0')}`;
  return `${prefix}${ymd}${loadPart}${txPart}`;
}

export function buildReceiptNumber(date: Date | string, sequenceNumber: number | bigint): string {
  const ymd = formatDateOnly(date).replace(/-/g, '');
  return `RCP-${ymd}-${String(sequenceNumber).padStart(6, '0')}`;
}

export async function nextGlobalTransactionSequence(tx: Prisma.TransactionClient): Promise<bigint> {
  const rows = await tx.$queryRaw<Array<{ val: bigint }>>`SELECT nextval('global_transaction_seq') AS val`;
  if (!rows[0]) {
    throw new Error('Failed to fetch global_transaction_seq.');
  }
  return BigInt(rows[0].val);
}
