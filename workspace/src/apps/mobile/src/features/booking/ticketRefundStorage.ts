import * as SecureStore from 'expo-secure-store';

function storageKey(accountId: string, bookingId: string): string {
  const safeAccountId = accountId.replace(/[^a-zA-Z0-9._-]/g, '_');
  const safeBookingId = bookingId.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `blue_ticket_refund_v1_${safeAccountId}_${safeBookingId}`;
}

export async function saveTicketRefundAmount(
  accountId: string,
  bookingId: string,
  amountVnd: number,
): Promise<void> {
  if (!accountId || !bookingId || !Number.isFinite(amountVnd) || amountVnd < 0) return;
  await SecureStore.setItemAsync(storageKey(accountId, bookingId), String(amountVnd));
}

export async function getTicketRefundAmount(
  accountId: string,
  bookingId: string,
): Promise<number | null> {
  if (!accountId || !bookingId) return null;
  const saved = await SecureStore.getItemAsync(storageKey(accountId, bookingId));
  if (saved === null) return null;
  const amount = Number(saved);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}
