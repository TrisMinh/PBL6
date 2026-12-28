import { createProductionApiRepository } from './createProductionApiRepository';

const base = 'http://localhost:5080/api/v1';
const session = {
  sessionId: 'session', accountId: 'customer', role: 'customer' as const,
  accessToken: 'test', expiresAt: Date.now() + 60000,
};
const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; });

test('reads all ticket pages and preserves used and refunded status', async () => {
  const request = jest.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ totalPages: 2, items: [{ id: 'a', status: 'USED' }] }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ totalPages: 2, items: [{ id: 'b', status: 'REFUNDED' }] }) });
  global.fetch = request;
  const result = await createProductionApiRepository(base).getTickets(session);
  expect(result).toMatchObject({ ok: true, value: [{ id: 'a', status: 'used' }, { id: 'b', status: 'refunded' }] });
  expect(request.mock.calls[1][0]).toBe(base + '/tickets?page=1&size=100');
});

test('requests trip details in batches of at most 100 IDs', async () => {
  const request = jest.fn().mockResolvedValue({ ok: true, json: async () => [] });
  global.fetch = request;
  const repository = createProductionApiRepository(base);
  await repository.getTripsByIds?.(Array.from({ length: 101 }, (_, i) => String(i)));
  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls[1][0]).toBe(base + '/trips/details?ids=100');
});

const response = (data: unknown): {ok:boolean;json:()=>Promise<unknown>} => ({ ok: true, json: async () => data });
const user = { id: 'customer', fullName: 'Minh An', phone: '+84901234567', email: 'an@example.test', rowVersion: 8 };
const preferences = { avatar: 'data:image/webp;base64,YQ==', province: 'Huế', reminder: true, journey: true, offers: false };

test('profile comes from Identity and its version guards edits from another device', async () => {
  const request = jest.fn()
    .mockResolvedValueOnce(response(user))
    .mockResolvedValueOnce(response(preferences))
    .mockResolvedValueOnce({ ok: false, status: 409, json: async () => ({ error: { message: 'Conflict' } }) });
  global.fetch = request;
  const repository = createProductionApiRepository(base);
  const profile = await repository.getAccountProfile(session);
  expect(profile).toMatchObject({ ok: true, value: { avatarUri: preferences.avatar, rowVersion: 8, preferences: { province: 'Huế' } } });
  const update = await repository.updateAccountProfile(session, { fullName: 'Minh Anh', expectedVersion: 8 });
  expect(update.ok).toBe(false);
  expect(JSON.parse(request.mock.calls[2][1].body)).toEqual({ fullName: 'Minh Anh', expectedVersion: 8 });
});

test('changing a reminder preserves the latest avatar and other web preferences', async () => {
  const request = jest.fn().mockResolvedValueOnce(response(preferences))
    .mockResolvedValueOnce(response({ ...preferences, reminder: false }));
  global.fetch = request;
  const repository = createProductionApiRepository(base);
  const result = await repository.savePreferences?.(session, { reminder: false });
  expect(result).toMatchObject({ ok: true, value: { reminder: false } });
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({ ...preferences, reminder: false });
});

test('uploads avatar data without replacing notification settings', async () => {
  const avatar = 'data:image/webp;base64,Yg==';
  const request = jest.fn().mockResolvedValueOnce(response(preferences))
    .mockResolvedValueOnce(response({ ...preferences, avatar })).mockResolvedValueOnce(response(user));
  global.fetch = request;
  const result = await createProductionApiRepository(base).updateAccountAvatar(session, avatar);
  expect(result).toMatchObject({ ok: true, value: { avatarUri: avatar } });
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({ ...preferences, avatar });
});

test('password change accepts the empty success response from Identity', async () => {
  const request = jest.fn().mockResolvedValueOnce({ ok: true, status: 204 });
  global.fetch = request;
  const result = await createProductionApiRepository(base).changePassword(session, 'old', 'new');
  expect(result.ok).toBe(true);
  expect(request).toHaveBeenCalledWith(base + '/users/me/password', expect.objectContaining({ method: 'POST' }));
});

test('preserves ticket-specific stops, payment channel, booking code and ticket price', async () => {
  const journey = { bookingCode: 'BK123', seatId: 'seat-1', pickupStopId: 'middle', dropoffStopId: 'end' };
  global.fetch = jest.fn().mockResolvedValueOnce(response({
    totalPages: 1,
    items: [{ id: 't', status: 'ISSUED', seatCode: 'A01', paymentChannel: 'PAY_LATER', unitPrice: 225000, journey }],
  }));
  const tickets = await createProductionApiRepository(base).getTickets(session);
  expect(tickets).toMatchObject({
    ok: true, value: [{ journey, paymentChannel: 'PAY_LATER', seatId: 'A01', fareVnd: 225000 }],
  });
});

test('search all omits both province filters and loads later pages', async () => {
  const request = jest.fn().mockImplementation(async () => ({
    ok: true,
    json: async () => ({ totalPages: 2, items: [{ id: 'trip', status: 'SCHEDULED', fare: { amount: 100000 } }] }),
  }));
  global.fetch = request;
  const result = await createProductionApiRepository(base).search({
    origin: '', destination: '', departureDate: '2026-12-30', passengerCount: 1,
  });
  expect(result.ok && result.value.length).toBe(2);
  expect(request.mock.calls[1][0]).toBe(base + '/trips?departureDate=2026-12-30&passengerCount=1&page=1&size=50&sort=DEPARTURE_ASC');
});
