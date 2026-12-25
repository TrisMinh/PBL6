import { createProductionApiRepository } from '../../repositories/api/createProductionApiRepository';
import { createManifestRepository, createMemoryManifestStorage } from './driverManifestRepository';
import { manifestSummary } from './manifestSummary';
import { createDriverTripRepository, createMemoryTripStorage, type DriverTripRepository } from './driverTripRepository';
import type { Session, ManifestEntry } from '../../domain/types';

const session: Session = {
  sessionId: 's',
  accountId: 'd',
  role: 'driver',
  accessToken: 'test',
  expiresAt: Date.now() + 600000,
};
const base = 'http://localhost:5080/api/v1';
const response = (value: unknown): { ok: boolean; json: () => Promise<unknown> } => ({
  ok: true,
  json: async () => value,
});
const original = global.fetch;
afterEach(() => {
  global.fetch = original;
});
const passenger = {
  ticketId: 't',
  passengerName: 'Test',
  seatCode: 'A01',
  pickupStopName: 'Stop',
  status: 'ISSUED',
};
const ticket = { id: 't', tripId: 'trip', rowVersion: 8 };
const trips = {
  get: async () => ({
    ok: true,
    value: { id: 'trip', stage: 'boarding', pickupAddress: 'Stop', version: 1 },
  }),
} as unknown as DriverTripRepository;
function setup(reasonCode?: string): {
  repo: ReturnType<typeof createManifestRepository>;
  request: jest.Mock<Promise<ReturnType<typeof response>>, [string, RequestInit?]>;
  api: ReturnType<typeof createProductionApiRepository>;
} {
  const request = jest.fn(async (url: string, _opts?: RequestInit) => {
    if (url.endsWith('/tickets/validate'))
      return response({ valid: !reasonCode, reasonCode, ticket });
    if (url.endsWith('/manifest')) return response({ passengers: [passenger] });
    if (url.endsWith('/check-in')) return response({ ...ticket, status: 'CHECKED_IN' });
    throw Error('Unexpected URL ' + url);
  });
  global.fetch = request as unknown as typeof fetch;
  const api = createProductionApiRepository(base);
  const repo = createManifestRepository(trips, createMemoryManifestStorage(), api);
  return { repo, request, api };
}
test('an issued ticket needs confirmation, using the original version and operation key', async () => {
  const { repo, request, api } = setup();
  const preview = await repo.preview!('trip', 'code', session);
  expect(preview).toMatchObject({
    outcome: 'confirm',
    rowVersion: 8,
    passenger: { id: 't', seat: 'A01' },
  });
  if (preview.outcome !== 'confirm') throw Error('missing preview');
  const direct = await api.checkIn({
    session,
    tripId: 'trip',
    ticketCode: 'code',
    idempotencyKey: 'a',
  });
  expect(direct.ok).toBe(false);
  expect(request.mock.calls.filter(([url]) => url.endsWith('/check-in'))).toHaveLength(0);
  const result = await repo.check('trip', 'code', 1, 'op', session, preview);
  expect(result.outcome).toBe('success');
  const writes = request.mock.calls.filter(([url]) => url.endsWith('/check-in'));
  expect(writes).toHaveLength(1);
  expect(JSON.parse(String(writes[0]?.[1]?.body))).toEqual({
    tripId: 'trip',
    scannedToken: 'code',
    expectedVersion: 8,
  });
  expect(new Headers(writes[0]?.[1]?.headers).get('Idempotency-Key')).toBe('op');
});
test.each([
  ['CHECKED_IN', 'already'],
  ['CANCELLED', 'cancelled'],
  ['REFUNDED', 'refunded'],
  ['TRIP_CANCELLED', 'cancelled'],
])('rejects %s without a write', async (reason, outcome) => {
  const { repo, request } = setup(reason);
  expect(await repo.preview!('trip', 'code', session)).toMatchObject({ outcome });
  expect(request).toHaveBeenCalledTimes(1);
});
test('counts only active passengers in a mixed manifest', () => {
  const rows = ['issued', 'checkedIn', 'cancelled', 'refunded', 'used'].map((status) => ({
    status,
    checkedIn: status === 'checkedIn',
  })) as ManifestEntry[];
  expect(manifestSummary(rows)).toEqual({ capacity: 2, boarded: 1 });
});
test('batches assigned trip details, preserves order and uses the assigned plate', async () => {
  const request = jest
    .fn()
    .mockResolvedValueOnce(
      response([
        { tripId: 'b', active: true },
        { tripId: 'a', active: true },
        { tripId: 'c', active: false },
      ]),
    )
    .mockResolvedValueOnce(
      response(['a', 'b'].map((id) => ({ id, status: 'SCHEDULED', fare: { amount: 1 } }))),
    )
    .mockResolvedValueOnce(response([{ tripId: 'a', plateNumber: 'TEST' }]));
  global.fetch = request;
  const api = createProductionApiRepository(base);
  const result = await api.getAssignedTrips(session);
  expect(request).toHaveBeenCalledTimes(3);
  expect(result).toMatchObject({
    ok: true,
    value: [{ id: 'b' }, { id: 'a', plateNumber: 'TEST' }],
  });
});

test('driver detail separates manifest denial from assignment denial and retries without stale passengers', async () => {
  const authority = {
    kind: 'http',
    validateSession: jest.fn().mockResolvedValue({ ok: true, value: session }),
    getAssignedTrip: jest.fn().mockResolvedValue({ ok: true, value: {
      id: 'trip', pickupStops: [], dropoffStops: [], plateNumber: 'TEST',
      departureAt: '2026-12-26T00:00:00Z', arrivalAt: '2026-12-26T01:00:00Z',
    } }),
    getManifest: jest.fn().mockResolvedValueOnce({ ok: false, code: 'forbidden' })
      .mockResolvedValueOnce({ ok: true, value: [] })
      .mockResolvedValueOnce({ ok: false, code: 'network' })
      .mockResolvedValueOnce({ ok: false, code: 'unauthorized' }),
  };
  const repo = createDriverTripRepository(authority as unknown as Parameters<typeof createDriverTripRepository>[0],
    { storage: createMemoryTripStorage() });
  const read = () => repo.get('trip', session);
  await expect(read()).resolves.toMatchObject({ ok: true, value: { id: 'trip', boarded: null, capacity: null } });
  await expect(read()).resolves.toMatchObject({ ok: true, value: { boarded: 0, capacity: 0 } });
  await expect(read()).resolves.toMatchObject({ ok: true, value: { boarded: null, capacity: null } });
  await expect(read()).resolves.toMatchObject({ ok: false, code: 'unauthorized' });
  authority.getAssignedTrip.mockResolvedValueOnce({ ok: false, code: 'forbidden' });
  await expect(read()).resolves.toMatchObject({ ok: false, code: 'forbidden' });
  expect(authority.getManifest).toHaveBeenCalledTimes(4);
});
