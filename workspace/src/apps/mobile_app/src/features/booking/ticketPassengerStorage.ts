import * as SecureStore from 'expo-secure-store';

export type TicketPassengerInfo = {
  seatId: string;
  fullName: string;
  phone: string;
};

function storageKey(accountId: string, bookingId: string): string {
  const safeAccountId = accountId.replace(/[^a-zA-Z0-9._-]/g, '_');
  const safeBookingId = bookingId.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `blue_ticket_passengers_v1_${safeAccountId}_${safeBookingId}`;
}

export async function saveTicketPassengerInfo(
  accountId: string,
  bookingId: string,
  passengers: TicketPassengerInfo[],
): Promise<void> {
  const valid = passengers.filter(
    (passenger) => passenger.seatId && passenger.fullName.trim() && passenger.phone.trim(),
  );
  if (!accountId || !bookingId || !valid.length) return;
  await SecureStore.setItemAsync(storageKey(accountId, bookingId), JSON.stringify(valid));
}

export async function getTicketPassengerInfo(
  accountId: string,
  bookingId: string,
): Promise<TicketPassengerInfo[]> {
  if (!accountId || !bookingId) return [];
  const saved = await SecureStore.getItemAsync(storageKey(accountId, bookingId));
  if (!saved) return [];
  try {
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TicketPassengerInfo =>
        !!item &&
        typeof item === 'object' &&
        typeof item.seatId === 'string' &&
        typeof item.fullName === 'string' &&
        typeof item.phone === 'string',
    );
  } catch {
    return [];
  }
}
