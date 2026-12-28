export function vehicleLabel(code?: string): string {
  const labels: Record<string, string> = {
    SLEEPER_34: 'Giường nằm 34 chỗ', CABIN_22: 'Cabin 22 chỗ',
    SLEEPER: 'Xe giường nằm', LIMOUSINE: 'Xe limousine', STANDARD: 'Xe ghế ngồi',
  };
  return code ? labels[code] ?? code : 'Theo chuyến';
}

export interface SearchTrip {
  id: string;
  operator: string;
  initials: string;
  color: string;
  departure: string;
  arrival: string;
  vehicle: string;
  fare: number;
  seats: number | null;
  pickup: string;
  dropoff: string;
  origin?: string;
  destination?: string;
  departureDate?: string;
  vehicleTypeCode?: string;
  organizationId?: string;
  pickupStopOptions?: Array<{ id: string; name: string }>;
  dropoffStopOptions?: Array<{ id: string; name: string }>;
}

export function tripDisplayCode(trip: Pick<SearchTrip, 'id' | 'operator' | 'initials' | 'departure'>): string {
  const operatorCode = trip.operator === 'BLUE Express' ? 'BL' : (trip.initials || trip.operator.slice(0, 2)).toUpperCase();
  const sequence = trip.id.match(/(\d{3})$/)?.[1];
  return sequence ? `${operatorCode}${sequence}` : `${operatorCode}${trip.departure.replace(':', '')}`;
}
export const VEHICLES = [
  'Giường nằm 40 chỗ',
  'Limousine 11 chỗ',
  'Ghế ngồi 29 VIP',
  'Limousine giường 34',
  'Giường nằm 44 chỗ',
  'Limousine 9 chỗ',
  'Limousine 16 chỗ',
  'Ghế ngồi 16 chỗ',
  'Ghế ngồi 29 chỗ',
  'Ghế ngồi 45 chỗ',
  'Cabin 20 phòng',
  'Cabin 22 phòng',
  'Cabin đôi 24 phòng',
  'Giường nằm 36 chỗ',
  'Limousine 24 chỗ',
] as const;
export type SortOrder = 'early' | 'late' | 'price-low' | 'price-high';
export interface SearchFilters {
  sort: SortOrder;
  period: string;
  time: string;
  vehicle: string;
  operator: string;
  pickup: string;
  dropoff: string;
  minFare: string;
  maxFare: string;
}
export const INITIAL_FILTERS: SearchFilters = {
  sort: 'early',
  period: '',
  time: '',
  vehicle: '',
  operator: '',
  pickup: '',
  dropoff: '',
  minFare: '',
  maxFare: '',
};
const firstTrips: SearchTrip[] = [
  {
    id: 'BL201',
    operator: 'BLUE Express',
    initials: '',
    color: '#2E65E4',
    departure: '07:30',
    arrival: '13:45',
    vehicle: VEHICLES[0],
    fare: 320000,
    seats: 18,
    pickup: 'Miền Đông',
    dropoff: 'Bến xe Lâm Đồng',
  },
  {
    id: 'TB105',
    operator: 'Thành Bưởi',
    initials: 'TB',
    color: '#19B388',
    departure: '08:15',
    arrival: '14:30',
    vehicle: VEHICLES[1],
    fare: 350000,
    seats: 9,
    pickup: 'Miền Đông',
    dropoff: 'Bến xe Lâm Đồng',
  },
  {
    id: 'PT212',
    operator: 'Phương Trang',
    initials: 'PT',
    color: '#F07A32',
    departure: '09:00',
    arrival: '15:20',
    vehicle: VEHICLES[2],
    fare: 300000,
    seats: 22,
    pickup: 'Miền Đông',
    dropoff: 'Bến xe Lâm Đồng',
  },
  {
    id: 'NK118',
    operator: 'Nguyễn Kim',
    initials: 'NK',
    color: '#925BE9',
    departure: '10:30',
    arrival: '16:45',
    vehicle: VEHICLES[3],
    fare: 380000,
    seats: 6,
    pickup: 'Miền Đông',
    dropoff: 'Bến xe Lâm Đồng',
  },
];
// All services are local demo fixtures, not live availability or confirmed schedules.
export const SEARCH_TRIPS: SearchTrip[] = [
  ...firstTrips,
  ...Array.from({ length: 8 }, (_, i) => ({
    ...(firstTrips[i % 4] ??
      firstTrips[0] ?? { operator: 'BLUE Express', initials: '', color: '#2E65E4' }),
    id: `MOCK-${i + 1}`,
    departure:
      ['12:00', '13:15', '14:30', '15:45', '18:00', '19:30', '21:00', '22:15'][i] ?? '22:15',
    arrival: ['18:15', '19:30', '20:45', '22:00', '00:15', '01:45', '03:15', '04:30'][i] ?? '04:30',
    vehicle: VEHICLES[i + 4] ?? VEHICLES[0],
    fare: 280000 + i * 15000,
    seats: 5 + i,
    pickup: i % 2 ? 'An Sương' : 'Miền Đông',
    dropoff: i % 2 ? 'Trung tâm Lâm Đồng' : 'Bến xe Lâm Đồng',
  })),
];
export function demoTripsFor({ origin, destination, departureDate }: import('../../shared/components/TripSearchPickers').TripSelection): SearchTrip[] {
  if (!origin || !destination) {
    return ([['TP.HCM', 'Đà Lạt'], ['Hà Nội', 'Sa Pa'], ['Đà Nẵng', 'Huế']] as const)
      .filter(([from, to]) => (!origin || origin === from) && (!destination || destination === to))
      .flatMap(([from, to]) => demoTripsFor({ origin: from, destination: to, departureDate }));
  }
  const date = departureDate.split('-').reverse().join('/');
  if (['TP.HCM', 'Hồ Chí Minh'].includes(origin) && ['Đà Lạt', 'Lâm Đồng'].includes(destination)) {
    return SEARCH_TRIPS.map((trip) => ({ ...trip, origin, destination, departureDate: date }));
  }
  const route = [
    { id: 'SP301', origin: 'Hà Nội', destination: 'Sa Pa', pickup: 'Mỹ Đình', dropoff: 'Bến xe Sa Pa', fare: 320000, arrival: '13:45' },
    { id: 'HU302', origin: 'Đà Nẵng', destination: 'Huế', pickup: 'Bến xe Đà Nẵng', dropoff: 'Bến xe phía Nam Huế', fare: 150000, arrival: '10:00' },
  ].find((item) => item.origin === origin && item.destination === destination);
  if (!route) return [];
  return [{
    ...route, departureDate: date, operator: 'BLUE Express', initials: 'BL', color: '#2E65E4',
    departure: '07:30', vehicle: VEHICLES[0], seats: 18,
    pickupStopOptions: [{ id: route.id + '-from', name: route.pickup }],
    dropoffStopOptions: [{ id: route.id + '-to', name: route.dropoff }],
  }];
}

export function filterTrips(trips: readonly SearchTrip[], filters: SearchFilters): SearchTrip[] {
  const min = filters.minFare ? Number(filters.minFare) : 0;
  const max = filters.maxFare ? Number(filters.maxFare) : Infinity;
  if (!Number.isFinite(min) || Number.isNaN(max) || min < 0 || max < min) return [];
  if (filters.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(filters.time)) return [];
  const matches = trips.filter((t) => {
    const hour = Number(t.departure.split(':')[0]);
    const period = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
    return (
      (!filters.period || period === filters.period) &&
      (!filters.time || t.departure === filters.time) &&
      (!filters.vehicle || t.vehicle === filters.vehicle) &&
      (!filters.operator || t.operator === filters.operator) &&
      (!filters.pickup || t.pickup === filters.pickup || t.pickupStopOptions?.some((stop) => stop.id === filters.pickup)) &&
      (!filters.dropoff || t.dropoff === filters.dropoff || t.dropoffStopOptions?.some((stop) => stop.id === filters.dropoff)) &&
      t.fare >= min &&
      t.fare <= max
    );
  });
  return matches.sort((a, b) =>
    filters.sort === 'price-low'
      ? a.fare - b.fare
      : filters.sort === 'price-high'
        ? b.fare - a.fare
        : filters.sort === 'late'
          ? b.departure.localeCompare(a.departure)
          : a.departure.localeCompare(b.departure),
  );
}
export function formatFare(fare: number): string {
  return `${fare.toLocaleString('vi-VN')}đ`;
}

export function emptySearchMessage(filters: SearchFilters): string {
  const price = Boolean(filters.minFare || filters.maxFare);
  const other = filters.time || filters.period || filters.operator || filters.pickup || filters.dropoff;
  if (other || (price && filters.vehicle)) return 'Không có chuyến phù hợp với bộ lọc hiện tại.';
  if (price) return 'Không có chuyến trong khoảng giá đã chọn.';
  if (filters.vehicle) return 'Không có chuyến thuộc loại xe đã chọn.';
  return 'Chưa có chuyến cho hành trình và ngày đã chọn.';
}
