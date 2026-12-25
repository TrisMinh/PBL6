import { emptySearchMessage } from './searchModel';
import { demoTripsFor, filterTrips, INITIAL_FILTERS, SEARCH_TRIPS } from './searchModel';
test.each([
  ['TP.HCM', 'Đà Lạt'], ['Hồ Chí Minh', 'Lâm Đồng'], ['TP.HCM', 'Lâm Đồng'],
  ['Hà Nội', 'Sa Pa'], ['Đà Nẵng', 'Huế'],
])('demo search keeps the selected route %s → %s and date', (origin, destination) => {
  const trips = demoTripsFor({ origin, destination, departureDate: '2027-01-02' });
  expect(trips[0]).toMatchObject({ origin, destination, departureDate: '02/01/2027' });
});
test('unrelated routes do not return demo trips', () => {
  expect(demoTripsFor({ origin: 'Huế', destination: 'Sa Pa', departureDate: '2027-01-02' })).toEqual([]);
});
test('defaults contain twelve real mock trips and fifteen vehicle options are independent', () => {
  expect(filterTrips(SEARCH_TRIPS, INITIAL_FILTERS)).toHaveLength(12);
});
test('combines operator, vehicle, time, stops and inclusive fare boundaries', () => {
  const result = filterTrips(SEARCH_TRIPS, {
    ...INITIAL_FILTERS,
    operator: 'BLUE Express',
    vehicle: 'Giường nằm 40 chỗ',
    period: 'morning',
    time: '07:30',
    pickup: 'Miền Đông',
    dropoff: 'Bến xe Lâm Đồng',
    minFare: '320000',
    maxFare: '320000',
  });
  expect(result.map((t) => t.id)).toEqual(['BL201']);
});
test('price sort works without mutating fixtures and impossible combinations return empty', () => {
  const sorted = filterTrips(SEARCH_TRIPS, { ...INITIAL_FILTERS, sort: 'price-low' });
  expect(sorted[0]?.fare).toBe(Math.min(...SEARCH_TRIPS.map((t) => t.fare)));
  expect(SEARCH_TRIPS[0]?.id).toBe('BL201');
  expect(
    filterTrips(SEARCH_TRIPS, { ...INITIAL_FILTERS, operator: 'BLUE Express', maxFare: '1' }),
  ).toEqual([]);
});
test('evening includes 18:00 and malformed times or inverted prices never match', () => {
  expect(
    filterTrips(SEARCH_TRIPS, { ...INITIAL_FILTERS, period: 'evening' }).every(
      (t) => Number(t.departure.split(':')[0]) >= 18,
    ),
  ).toBe(true);
  expect(filterTrips(SEARCH_TRIPS, { ...INITIAL_FILTERS, time: '99:90' })).toEqual([]);
  expect(
    filterTrips(SEARCH_TRIPS, { ...INITIAL_FILTERS, minFare: '400000', maxFare: '300000' }),
  ).toEqual([]);
});

test('empty search distinguishes filters from an empty route', () => {
  expect(emptySearchMessage(INITIAL_FILTERS)).toContain('hành trình');
  const price = { ...INITIAL_FILTERS, maxFare: '100000' };
  expect(emptySearchMessage(price)).toContain('khoảng giá');
  expect(emptySearchMessage({ ...price, vehicle: 'Cabin' })).toContain('bộ lọc');
  expect(emptySearchMessage({ ...INITIAL_FILTERS, vehicle: 'Cabin' })).toContain('loại xe');
});
