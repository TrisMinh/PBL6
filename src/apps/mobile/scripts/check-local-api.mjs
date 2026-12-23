// Node 24. Read-only workflow except for opening and closing demo sessions.
import assert from 'node:assert/strict';
import { createProductionApiRepository } from '../src/repositories/api/createProductionApiRepository.ts';

const api = createProductionApiRepository('http://127.0.0.1:5080/api/v1');
const get = async (label, promise) => {
  const result = await promise;
  if (!result.ok) throw Error(label + ' failed: ' + result.code);
  console.log('OK', label);
  return result.value;
};
const withSession = async (role, account, run) => {
  const session = await get(
    role + ' login',
    api.login({
      identifier: account + '@demo.blue.example.test',
      password: process.env.PBL6_DEMO_PASSWORD,
    }),
  );
  try {
    assert.equal(session.role, role);
    await get(role + ' session', api.validateSession(session));
    await run(session);
  } finally {
    await api.logout(session);
  }
};
if (!process.env.PBL6_DEMO_PASSWORD)
  throw Error('Set PBL6_DEMO_PASSWORD to the local demo password.');
await get('Gateway health', api.initialize());
const routes = await get('routes', api.listRoutes());
assert(routes.length > 0);
const date = new Date(Date.now() + 86400000).toLocaleDateString('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh',
});
let trip;
for (const route of routes.slice(0, 5)) {
  const trips = await get(
    'search',
    api.search({ ...route, departureDate: date, passengerCount: 1 }),
  );
  if (trips.length) {
    trip = trips[0];
    break;
  }
}
assert(trip, 'Local demo needs a departure tomorrow');
await withSession('customer', 'customer.00001', async (session) => {
  const seats = await get('seats', api.getSeats(trip.id, session));
  assert(seats.length > 0);
  await get('profile', api.getAccountProfile(session));
  await get('notifications', api.listNotifications(session));
  const page = await get('tickets', api.getTicketPage(session, 'all', 0));
  assert(Number.isInteger(page.upcomingCount) && Number.isInteger(page.pastCount));
  if (page.items.length) await get('ticket details', api.getTicket(page.items[0].id, session));
});
await withSession('driver', 'driver.01.01', async (session) => {
  await get('driver profile', api.getDriverAccount(session));
  const trips = await get('driver assignments', api.getAssignedTrips(session));
  const assigned = trips.find((t) => t.plateNumber);
  assert(assigned, 'Expected a scheduled demo trip with a plate');
  const detail = await get('driver trip', api.getAssignedTrip(assigned.id, session));
  assert.equal(detail.plateNumber, assigned.plateNumber);
  const rows = await get('manifest', api.getManifest(assigned.id, session));
  assert(Array.isArray(rows));
  const bad = await api.validateTicket(assigned.id, 'PBL6-INVALID-TEST-TICKET', session);
  assert(!bad.ok && bad.code === 'notFound', 'Invalid ticket must return notFound');
  console.log('OK invalid ticket rejected without check-in');
});
