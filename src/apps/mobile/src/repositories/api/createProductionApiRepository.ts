import type {
  CheckInResult,
  BookingReview,
  CancellationQuote,
  CreatedBooking,
  DriverAccount,
  ErrorCode,
  ManifestEntry,
  NotificationPage,
  PaymentAttempt,
  Refund,
  RegistrationChallenge,
  Result,
  SearchInput,
  Seat,
  SeatHold,
  Session,
  Ticket,
  Trip,
  TripStatus,
} from '../../domain/types';
import type { TravelRepository } from '../contracts/TravelRepository';
import type { AccountProfile } from '../contracts/TravelRepository';

type ApiError = { error?: { code?: string; message?: string } };
type ApiTrip = {
  id: string;
  organizationId?: string;
  operatorName?: string;
  busType?: string;
  departureAt: string;
  arrivalAt: string;
  origin: string;
  destination: string;
  fare: { amount: number; currency: string };
  status: string;
  sellable: boolean;
  availableSeatCount?: number | null;
  stops?: Array<{
    id: string;
    name: string;
    address?: string | null;
    pickupAllowed: boolean;
    dropoffAllowed: boolean;
  }>;
  rowVersion: number;
};
type ApiTicket = {
  id: string;
  bookingId: string;
  tripId: string;
  publicCode: string;
  passengerName: string;
  bookingPhone?: string | null;
  journey?: Ticket['journey'];
  unitPrice?: number;
  seatCode: string;
  status: string;
  qrPayload?: string | null;
  rowVersion: number;
  paymentChannel?: string;
  issuedAt?: string;
  checkedInAt?: string | null;
};
type ApiBooking = {
  id: string;
  code: string;
  customerId: string;
  tripId: string;
  status: string;
  paymentChannel: string;
  contact: { fullName: string; email: string; phone: string };
  subtotal: number;
  discount: number;
  fee: number;
  total: number;
  currency: string;
  expiresAt: string;
  items: Array<{
    seatId: string;
    fullName: string;
    phone?: string;
    pickupStopId: string;
    dropoffStopId: string;
  }>;
  rowVersion: number;
};
type ApiPayment = {
  id: string;
  bookingId: string;
  status: string;
  amount: number;
  currency: string;
  provider: string;
  providerAction?: Record<string, string> | null;
  statusUrl?: string | null;
  rowVersion: number;
};
type ApiRefund = {
  id: string;
  refundReference: string;
  paymentId: string;
  bookingId: string;
  amount: number;
  currency: string;
  status: string;
  reason: string;
  createdAt?: string;
};
type ApiSeat = {
  deck?: number;
  row?: number;
  column?: number;
  id: string;
  code: string;
  type: string;
  status: string;
  price: { amount: number; currency: string };
  rowVersion: number;
};
type ApiSeatHold = {
  holdToken: string;
  tripId: string;
  status: string;
  seats: ApiSeat[];
  expiresAt: string;
  serverTime: string;
};

const failure = <T>(code: ErrorCode, message: string): Result<T> => ({
  ok: false,
  code,
  message,
});
const unsupported = <T>(operation: string): Result<T> =>
  failure('notImplemented', `Production API không có endpoint cho ${operation}.`);

function roleOf(roles: string[]): Session['role'] | null {
  if (roles.some((role) => role.toUpperCase() === 'CUSTOMER')) return 'customer';
  if (roles.some((role) => role.toUpperCase() === 'DRIVER')) return 'driver';
  return null;
}

function mapStatus(status: string): TripStatus {
  switch (status.toUpperCase()) {
    case 'BOARDING':
      return 'boarding';
    case 'DEPARTED':
      return 'departed';
    case 'IN_TRANSIT':
      return 'inTransit';
    case 'ARRIVED':
      return 'arrived';
    case 'COMPLETED':
    case 'CANCELLED':
      return 'completed';
    default:
      return 'scheduled';
  }
}

function mapTrip(raw: ApiTrip): Trip {
  const stops = raw.stops ?? [];
  const mapStop = (stop: NonNullable<ApiTrip['stops']>[number]): Trip['pickupStops'][number] => ({
    id: stop.id,
    name: stop.name,
    address: stop.address ?? '',
  });
  return {
    id: raw.id,
    organizationId: raw.organizationId,
    origin: raw.origin,
    destination: raw.destination,
    departureAt: raw.departureAt,
    arrivalAt: raw.arrivalAt,
    fareVnd: raw.fare.amount,
    status: mapStatus(raw.status),
    version: raw.rowVersion,
    operatorName: raw.operatorName,
    vehicleType: raw.busType,
    availableSeatCount: raw.availableSeatCount,
    pickupStops: stops.filter((stop) => stop.pickupAllowed).map(mapStop),
    dropoffStops: stops.filter((stop) => stop.dropoffAllowed).map(mapStop),
  };
}

function mapTicket(raw: ApiTicket): Ticket {
  const status: Ticket['status'] =
    raw.status === 'CANCELLED'
      ? 'cancelled'
      : raw.status === 'REFUNDED'
        ? 'refunded'
        : raw.status === 'CHECKED_IN'
          ? 'checkedIn'
          : raw.status === 'USED' ? 'used' : 'issued';
  return {
    id: raw.id,
    bookingId: raw.bookingId,
    code: raw.publicCode,
    bookingPhone: raw.bookingPhone ?? '',
    journey: raw.journey,
    paymentChannel: raw.paymentChannel,
    fareVnd: raw.unitPrice,
    tripId: raw.tripId,
    seatId: raw.seatCode,
    passengerName: raw.passengerName,
    status,
    qrPayload: raw.qrPayload ?? '',
  };
}

function mapPayment(raw: ApiPayment, idempotencyKey = raw.id): PaymentAttempt {
  const status = raw.status.toUpperCase();
  return {
    id: raw.id,
    draftId: raw.bookingId,
    accountId: '',
    state:
      status === 'SUCCEEDED'
        ? 'succeeded'
        : status === 'FAILED'
          ? 'failed'
          : status === 'CANCELLED'
            ? 'cancelled'
            : status === 'CREATED' || status === 'PENDING' || status === 'PROCESSING'
              ? 'pending'
              : 'unknown',
    ticketIds: [],
    idempotencyKey,
    provider: raw.provider,
    providerAction: raw.providerAction ?? undefined,
    statusUrl: raw.statusUrl ?? undefined,
  };
}

function apiTripStatus(status: TripStatus): string {
  switch (status) {
    case 'scheduled':
      return 'SCHEDULED';
    case 'boarding':
      return 'BOARDING';
    case 'departed':
      return 'DEPARTED';
    case 'inTransit':
      return 'IN_TRANSIT';
    case 'arrived':
      return 'ARRIVED';
    case 'completed':
      return 'COMPLETED';
  }
}
function mapRefundStatus(status: string): Refund['state'] {
  switch (status.toUpperCase()) {
    case 'SUCCEEDED':
    case 'COMPLETED':
      return 'succeeded';
    case 'FAILED':
    case 'REJECTED':
      return 'failed';
    case 'PENDING':
    case 'PROCESSING':
    case 'REQUESTED':
    case 'REFUND_PENDING':
      return 'pending';
    default:
      return 'unknown';
  }
}

function requestKey(prefix: string): string {
  const nativeUuid = (
    globalThis as { crypto?: { randomUUID?: () => string } }
  ).crypto?.randomUUID?.();
  return `${prefix}-${nativeUuid ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
}

function mapApiError(
  status: number,
  code?: string,
): 'validation' | 'unauthorized' | 'forbidden' | 'notFound' | 'conflict' | 'network' | 'unknown' {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notFound';
  if (status === 409) return 'conflict';
  if (status === 400 || code?.toLowerCase().includes('validation')) return 'validation';
  return 'unknown';
}

export function createProductionApiRepository(baseUrl: string): TravelRepository {
  const root = baseUrl.replace(/\/$/, '');
  let activeSession: Session | null = null;
  let refreshInFlight: Promise<Session | null> | null = null;
  const cancellationContext = new Map<string, { bookingId: string; version: number }>();
  const paymentKeys = new Map<string, string>();
  const api = async <T>(path: string, options: RequestInit = {}, session?: Session): Promise<T> => {
    const authSession = session && activeSession && session.accountId === activeSession.accountId
      && session.sessionId === activeSession.sessionId && activeSession.expiresAt >= session.expiresAt
      ? activeSession : session ?? activeSession ?? undefined;
    const send = async (
      currentSession: Session | undefined,
      mayRefresh: boolean,
    ): Promise<Response> => {
      const response = await fetch(`${root}${path}`, {
        ...options,
        headers: {
          Accept: 'application/json',
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...(currentSession ? { Authorization: `Bearer ${currentSession.accessToken}` } : {}),
          ...options.headers,
        },
      });
      if (
        response.status === 401 &&
        mayRefresh &&
        currentSession?.refreshToken &&
        path !== '/auth/refresh'
      ) {
        refreshInFlight ??= (async () => {
          const refreshed = await fetch(`${root}/auth/refresh`, {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
              'Idempotency-Key': `refresh-${currentSession.sessionId}`,
            },
            body: JSON.stringify({ refreshToken: currentSession.refreshToken }),
          }).catch(() => null);
          if (!refreshed?.ok) return null;
          const data = (await refreshed.json()) as {
            accessToken: string;
            refreshToken: string;
            expiresIn: number;
            sessionId: string;
            user: {
              id: string;
              roles: string[];
              organizationMemberships?: Array<{ roleCodes: string[] }>;
            };
          };
          const role = roleOf([
            ...(data.user.roles ?? []),
            ...(data.user.organizationMemberships ?? []).flatMap(
              (membership) => membership.roleCodes ?? [],
            ),
          ]);
          if (!role) return null;
          const next: Session = {
            accountId: data.user.id,
            sessionId: data.sessionId,
            role,
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
            expiresAt: Date.now() + data.expiresIn * 1000,
          };
          activeSession = next;
          return next;
        })().finally(() => {
          refreshInFlight = null;
        });
        const next = await refreshInFlight;
        if (next) return send(next, false);
      }
      return response;
    };
    const response = await send(authSession, true);
    if (!response.ok) {
      const detail = (await response.json().catch(() => ({}) as ApiError)) as ApiError;
      const error = new Error(
        detail.error?.message ?? `Production API returned HTTP ${response.status}`,
      ) as Error & { code: ReturnType<typeof mapApiError> };
      error.code = mapApiError(response.status, detail.error?.code);
      throw error;
    }
    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
  };
  type UserProfile = { id: string; fullName: string; email: string; phone: string; rowVersion: number };
  type Preferences = import('../contracts/TravelRepository').AccountPreferences & { avatar: string };
  const preferencesPath = '/users/me/preferences';
  const toProfile = (user: UserProfile): AccountProfile => ({
    accountId: user.id, fullName: user.fullName, email: user.email, phone: user.phone,
    rowVersion: user.rowVersion,
  });
  const readProfile = async (session: Session, saved?: Preferences): Promise<AccountProfile> => {
    const [user, preferences] = await Promise.all([
      api<UserProfile>('/users/me', {}, session),
      saved ?? api<Preferences>(preferencesPath, {}, session),
    ]);
    const { avatar, province, journey, reminder, offers } = preferences;
    return { ...toProfile(user), avatarUri: avatar || undefined, preferences: { province, journey, reminder, offers } };
  };
  const changePreferences = async (session: Session, changes: Partial<Preferences>): Promise<Preferences> => {
    const latest = await api<Preferences>(preferencesPath, {}, session);
    return api<Preferences>(preferencesPath, {
      method: 'PUT', body: JSON.stringify({ ...latest, ...changes }),
    }, session);
  };
  const resultOf = async <T>(work: () => Promise<T>): Promise<Result<T>> => {
    try {
      return { ok: true, value: await work() };
    } catch (error) {
      const typed = error as Error & { code?: ReturnType<typeof mapApiError> };
      return failure(
        typed.code ?? 'network',
        typed.message || 'Không kết nối được production API.',
      );
    }
  };
  const getTrip = async (id: string, session?: Session): Promise<Result<Trip>> =>
    resultOf(async () =>
      mapTrip(await api<ApiTrip>(`/trips/${encodeURIComponent(id)}`, {}, session)),
    );

  const driverPlates = async (session: Session): Promise<Map<string, string>> => {
    const work = await api<Array<{tripId: string; plateNumber: string}>>('/driver/trips', {}, session);
    return new Map(work.map(item => [item.tripId, item.plateNumber]));
  };

  const loadTripDetails = async (ids: string[], session?: Session): Promise<Trip[]> => {
    const trips: Trip[] = [];
    for (let i = 0; i < ids.length; i += 100) {
      const query = ids.slice(i, i + 100).map(encodeURIComponent).join(',');
      const page = await api<ApiTrip[]>('/trips/details?ids=' + query, {}, session);
      trips.push(...page.map(mapTrip));
    }
    return trips;
  };

  const implementations: Partial<TravelRepository> = {
    kind: 'http',
    async initialize() {
      return resultOf(async () => {
        const healthUrl = root.replace(/\/api\/v1$/, '') + '/live';
        const response = await fetch(healthUrl);
        if (!response.ok) throw new Error(`Backend health check trả HTTP ${response.status}.`);
      });
    },
    async login(input) {
      return resultOf(async () => {
        const auth = await api<{
          accessToken: string;
          refreshToken: string;
          expiresIn: number;
          sessionId: string;
          user: {
            id: string;
            roles: string[];
            organizationMemberships?: Array<{ roleCodes: string[] }>;
          };
        }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier: input.identifier, password: input.password }),
        });
        const role = roleOf([
          ...(auth.user.roles ?? []),
          ...(auth.user.organizationMemberships ?? []).flatMap(
            (membership) => membership.roleCodes ?? [],
          ),
        ]);
        if (!role)
          throw Object.assign(new Error('Tài khoản không có quyền Customer hoặc Driver.'), {
            code: 'forbidden' as const,
          });
        const session: Session = {
          accountId: auth.user.id,
          sessionId: auth.sessionId,
          role,
          accessToken: auth.accessToken,
          refreshToken: auth.refreshToken,
          expiresAt: Date.now() + auth.expiresIn * 1000,
        };
        activeSession = session;
        return session;
      });
    },
    async register(_input) {
      return failure(
        'notImplemented',
        'Đăng ký production cần xác minh email; dùng luồng requestRegistration/verifyRegistration.',
      );
    },
    async requestRegistration(input) {
      return resultOf(async () => {
        if (!input.email || !input.phone) {
          throw Object.assign(new Error('API đăng ký yêu cầu cả email và số điện thoại.'), {
            code: 'validation' as const,
          });
        }
        const accepted = await api<{ operationId: string; status: string }>('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            fullName: input.fullName,
            email: input.email,
            phone: input.phone,
            password: input.password,
          }),
        });
        return {
          challengeId: accepted.operationId,
          email: input.email,
        } satisfies RegistrationChallenge;
      });
    },
    async verifyRegistration(challengeId, code) {
      return resultOf(async () => {
        const auth = await api<{
          accessToken: string;
          refreshToken: string;
          expiresIn: number;
          sessionId: string;
          user: {
            id: string;
            roles: string[];
            organizationMemberships?: Array<{ roleCodes: string[] }>;
          };
        }>('/auth/verify', {
          method: 'POST',
          headers: { 'Idempotency-Key': `verify-registration-${challengeId}` },
          body: JSON.stringify({ challengeId, code }),
        });
        const role = roleOf([
          ...(auth.user.roles ?? []),
          ...(auth.user.organizationMemberships ?? []).flatMap(
            (membership) => membership.roleCodes ?? [],
          ),
        ]);
        if (!role)
          throw Object.assign(
            new Error('Tài khoản đã xác minh nhưng chưa có quyền Customer hoặc Driver.'),
            { code: 'forbidden' as const },
          );
        const session: Session = {
          accountId: auth.user.id,
          sessionId: auth.sessionId,
          role,
          accessToken: auth.accessToken,
          refreshToken: auth.refreshToken,
          expiresAt: Date.now() + auth.expiresIn * 1000,
        };
        activeSession = session;
        return session;
      });
    },
    async resendVerification(email) {
      return resultOf(() =>
        api<{ operationId: string }>('/auth/resend-verification', {
          method: 'POST',
          headers: { 'Idempotency-Key': requestKey('resend-verification') },
          body: JSON.stringify({ email: email.trim() }),
        }),
      );
    },
    async requestPasswordReset(email) {
      return resultOf(() =>
        api<{ operationId: string }>('/auth/forgot-password', {
          method: 'POST',
          headers: { 'Idempotency-Key': requestKey('forgot-password') },
          body: JSON.stringify({ email: email.trim() }),
        }),
      );
    },
    async resetPassword(input) {
      return resultOf(() =>
        api<void>('/auth/reset-password', {
          method: 'POST',
          headers: { 'Idempotency-Key': `reset-password-${input.challengeId}` },
          body: JSON.stringify(input),
        }),
      );
    },
    async logout(session) {
      await api<void>(
        '/auth/logout',
        {
          method: 'POST',
          headers: { 'Idempotency-Key': `logout-${session.sessionId}` },
        },
        session,
      ).catch(() => undefined);
      if (activeSession?.sessionId === session.sessionId) activeSession = null;
    },
    async validateSession(session) {
      return resultOf(async () => {
        if (!activeSession || activeSession.sessionId !== session.sessionId) activeSession = session;
        await api('/users/me/', {}, session);
        const current = activeSession ?? session;
        if (current.expiresAt <= Date.now())
          throw Object.assign(new Error('Phiên đăng nhập đã hết hạn.'), {
            code: 'unauthorized' as const,
          });
        return current;
      });
    },
    async changePassword(session, currentPassword, newPassword) {
      return resultOf(async () => {
        await api<void>('/users/me/password', {
          method: 'POST',
          body: JSON.stringify({ currentPassword, newPassword }),
        }, session);
        activeSession = null;
      });
    },
    async updateAccountAvatar(session, avatar) {
      return resultOf(async () => {
        const preferences = await changePreferences(session, { avatar });
        return readProfile(session, preferences);
      });
    },
    async savePreferences(session, changes) {
      return resultOf(async () => {
        const { province, journey, reminder, offers } = await changePreferences(session, changes);
        return { province, journey, reminder, offers };
      });
    },
    async getAccountProfile(session) {
      return resultOf(() => readProfile(session));
    },
    async updateAccountProfile(session, input) {
      return resultOf(async () => {
        const { fullName, phone, expectedVersion } = input;
        const updated = await api<UserProfile>('/users/me', {
          method: 'PATCH',
          body: JSON.stringify({ fullName, phone, expectedVersion }),
        }, session);
        return toProfile(updated);
      });
    },
    async listRoutes() {
      return resultOf(() => api<Array<{ origin: string; destination: string; tripCount: number }>>('/explore/routes'));
    },
    async search(input: SearchInput) {
      return resultOf(async () => {
        const query = new URLSearchParams({
          ...(input.origin ? { origin: input.origin } : {}),
          ...(input.destination ? { destination: input.destination } : {}),
          departureDate: input.departureDate,
          passengerCount: String(input.passengerCount),
          page: '0',
          size: '50',
          sort: 'DEPARTURE_ASC',
        });
        if (input.minFareVnd !== undefined) query.set('minPrice', String(input.minFareVnd));
        if (input.maxFareVnd !== undefined) query.set('maxPrice', String(input.maxFareVnd));
        if (input.busType) query.set('busType', input.busType);
        if (input.pickupStopId) query.set('pickupStopId', input.pickupStopId);
        if (input.dropoffStopId) query.set('dropoffStopId', input.dropoffStopId);
        if (input.organizationId) query.set('organizationId', input.organizationId);
        if (input.departurePeriod === 'morning') {
          query.set('departureTimeFrom', '00:00');
          query.set('departureTimeTo', '11:59');
        } else if (input.departurePeriod === 'afternoon') {
          query.set('departureTimeFrom', '12:00');
          query.set('departureTimeTo', '17:59');
        } else if (input.departurePeriod === 'evening') {
          query.set('departureTimeFrom', '18:00');
          query.set('departureTimeTo', '23:59');
        }
        const trips: Trip[] = [];
        for (let index = 0; ; index++) {
          query.set('page', String(index));
          const page = await api<{ items: ApiTrip[]; totalPages: number }>(`/trips?${query.toString()}`);
          trips.push(...page.items.map(mapTrip));
          if (!page.items.length || !(index + 1 < page.totalPages)) return trips;
        }
      });
    },
    async getTripsByIds(ids) {
      return resultOf(() => loadTripDetails(ids));
    },
    async getTrip(id) {
      return getTrip(id);
    },
    async getSeats(tripId, session) {
      return resultOf(async () => {
        const response = await api<{ seats: ApiSeat[] }>(
          `/trips/${encodeURIComponent(tripId)}/seats`,
          {},
          session,
        );
        if (!Array.isArray(response?.seats)) {
          throw new Error('Backend returned an invalid seat map response.');
        }
        if (response.seats.length === 0) {
          throw new Error('Backend returned an empty seat map for this trip.');
        }
        return response.seats.map((seat): Seat => ({
          id: seat.id,
          label: seat.code,
          deck: seat.deck,
          row: seat.row,
          column: seat.column,
          state:
            seat.status === 'AVAILABLE'
              ? 'available'
              : seat.status === 'HELD'
                ? 'heldByOther'
                : seat.status === 'BOOKED'
                  ? 'booked'
                  : 'disabled',
        }));
      });
    },
    async holdSeats(input) {
      return resultOf(async () => {
        const tripResult = await getTrip(input.tripId);
        if (!tripResult.ok)
          throw Object.assign(new Error(tripResult.message), { code: tripResult.code });
        const pickupStopId = input.pickupStopId ?? tripResult.value.pickupStops[0]?.id;
        const dropoffStopId = input.dropoffStopId ?? tripResult.value.dropoffStops.at(-1)?.id;
        if (!pickupStopId || !dropoffStopId) {
          throw Object.assign(new Error('Chuyến xe chưa có điểm đón/trả hợp lệ từ API.'), {
            code: 'validation' as const,
          });
        }
        const hold = await api<ApiSeatHold>(
          `/trips/${encodeURIComponent(input.tripId)}/seat-holds`,
          {
            method: 'POST',
            headers: { 'Idempotency-Key': input.idempotencyKey },
            body: JSON.stringify({ seatIds: input.seatIds, pickupStopId, dropoffStopId }),
          },
        );
        if (hold.status !== 'ACTIVE') {
          throw Object.assign(new Error(`API không giữ ghế được: ${hold.status}.`), {
            code: 'conflict' as const,
          });
        }
        return {
          id: hold.holdToken,
          tripId: hold.tripId,
          seatIds: hold.seats.map((seat) => seat.id),
          expiresAt: Date.parse(hold.expiresAt),
          version: 1,
          totalVnd: hold.seats.reduce((total, seat) => total + seat.price.amount, 0),
        } satisfies SeatHold;
      });
    },
    async revalidateHold({ holdId }) {
      return resultOf(async () => {
        const hold = await api<ApiSeatHold>(`/seat-holds/${encodeURIComponent(holdId)}`);
        if (hold.status !== 'ACTIVE') {
          throw Object.assign(new Error(`Giữ ghế không còn hiệu lực: ${hold.status}.`), {
            code: 'expired' as const,
          });
        }
        return {
          id: hold.holdToken,
          tripId: hold.tripId,
          seatIds: hold.seats.map((seat) => seat.id),
          expiresAt: Date.parse(hold.expiresAt),
          version: 1,
          totalVnd: hold.seats.reduce((total, seat) => total + seat.price.amount, 0),
        } satisfies SeatHold;
      });
    },
    async getTicketPage(session, scope, page) {
      return resultOf(async () => {
        const data = await api<{
          items: ApiTicket[]; totalElements: number; totalPages: number; upcomingCount: number; pastCount: number;
        }>(`/tickets?page=${page}&size=10&scope=${scope}`, {}, session);
        return { ...data, items: data.items.map(mapTicket) };
      });
    },
    async getBookingTickets(session, bookingId) {
      return resultOf(async () => {
        const tickets = await api<ApiTicket[]>(`/bookings/${encodeURIComponent(bookingId)}/tickets`, {}, session);
        return tickets.map(mapTicket);
      });
    },
    async getTickets(session) {
      return resultOf(async () => {
        const tickets: Ticket[] = [];
        for (let page = 0; ; page++) {
          const response = await api<{ items: ApiTicket[]; totalPages: number }>(
            `/tickets?page=${page}&size=100`, {}, session,
          );
          tickets.push(...response.items.map(mapTicket));
          if (!response.items.length || !(page + 1 < response.totalPages)) return tickets;
        }
      });
    },
    async listNotifications(session, input = {}) {
      return resultOf(() => {
        const query = new URLSearchParams({ limit: String(input.limit ?? 20) });
        if (input.cursor) query.set('cursor', input.cursor);
        return api<NotificationPage>(`/notifications?${query.toString()}`, {}, session);
      });
    },
    async markNotificationRead(session, notificationId) {
      return resultOf(() =>
        api<void>(
          `/notifications/${encodeURIComponent(notificationId)}/read`,
          {
            method: 'PATCH',
          },
          session,
        ),
      );
    },
    async getTicket(ticketId, session) {
      return resultOf(async () =>
        mapTicket(await api<ApiTicket>(`/tickets/${encodeURIComponent(ticketId)}`, {}, session)),
      );
    },
    async lookupTicket(input) {
      if ('qrPayload' in input) return failure('validation', 'Cần xác nhận số điện thoại hoặc email đặt vé.');
      return resultOf(async () => {
        const access = await api<{ token: string; ticketCodes: string[]; expiresAt: string }>(
          '/tickets/lookup',
          {
            method: 'POST',
            body: JSON.stringify({
              bookingCode: input.code.trim(),
              verificationValue: input.phone.trim(),
            }),
          },
        );
        const ticketCode =
          access.ticketCodes.find(
            (code) => code.toUpperCase() === input.code.trim().toUpperCase(),
          ) ?? access.ticketCodes[0];
        if (!ticketCode)
          throw Object.assign(new Error('Booking chưa có vé được phát hành.'), {
            code: 'notFound' as const,
          });
        const detail = await api<{ ticket: ApiTicket }>(
          `/tickets/lookup/${encodeURIComponent(ticketCode)}`,
          {
            headers: { 'X-Ticket-Lookup-Token': access.token },
          },
        );
        return mapTicket(detail.ticket);
      });
    },
    async getBookingReview(draftId, session) {
      return resultOf(async () => {
        const booking = await api<ApiBooking>(
          `/bookings/${encodeURIComponent(draftId)}`,
          {},
          session,
        );
        const passengers = booking.items.map((item) => ({
          seatId: item.seatId,
          fullName: item.fullName,
          phone: item.phone ?? booking.contact.phone,
        }));
        return {
          draftId: booking.id,
          passengers,
          totalVnd: booking.total,
          version: booking.rowVersion,
        } satisfies BookingReview;
      });
    },
    async createBooking(input) {
      return resultOf(async () => {
        const booking = await api<ApiBooking>(
          `/bookings`,
          {
            method: 'POST',
            headers: { 'Idempotency-Key': input.idempotencyKey },
            body: JSON.stringify({
              holdToken: input.holdId,
              contact: input.contact,
              passengers: input.passengers.map((passenger) => ({
                ...passenger,
                documentType: null,
                documentNumber: null,
              })),
              expectedTotal: input.expectedTotal,
              currency: 'VND',
              paymentChannel: input.paymentChannel,
            }),
          },
          input.session,
        );
        return {
          id: booking.id,
          code: booking.code,
          status: booking.status,
          totalVnd: booking.total,
          currency: booking.currency,
          expiresAt: booking.expiresAt,
          version: booking.rowVersion,
        } satisfies CreatedBooking;
      });
    },
    async createPayment(input) {
      return resultOf(async () => {
        const catalog = await api<{ provider: string; configured: boolean; methods: string[] }>(
          '/payment-methods',
          {},
          input.session,
        );
        if (
          catalog.provider !== 'SEPAY' ||
          !catalog.configured ||
          !catalog.methods.includes('BANK_TRANSFER')
        ) {
          throw Object.assign(
            new Error('Backend chưa bật phương thức thanh toán SePay chuyển khoản.'),
            { code: 'conflict' as const },
          );
        }
        const payment = await api<ApiPayment>(
          `/bookings/${encodeURIComponent(input.draftId)}/payments`,
          {
            method: 'POST',
            headers: { 'Idempotency-Key': input.idempotencyKey },
            body: JSON.stringify({
              provider: 'SEPAY',
              method: 'BANK_TRANSFER',
              returnUri: 'bluemobile://payment-result',
            }),
          },
          input.session,
        );
        paymentKeys.set(payment.id, input.idempotencyKey);
        return mapPayment(payment, input.idempotencyKey);
      });
    },
    async getPayment(attemptId, session) {
      return resultOf(async () =>
        mapPayment(
          await api<ApiPayment>(`/payments/${encodeURIComponent(attemptId)}`, {}, session),
          paymentKeys.get(attemptId) ?? attemptId,
        ),
      );
    },
    async reconcilePayment(attemptId, session) {
      return resultOf(async () =>
        mapPayment(
          await api<ApiPayment>(
            `/payments/${encodeURIComponent(attemptId)}/reconcile`,
            { method: 'POST' },
            session,
          ),
          paymentKeys.get(attemptId) ?? attemptId,
        ),
      );
    },
    async cancelPayment(attemptId, session, idempotencyKey) {
      return resultOf(() =>
        api<{ operationId: string; status: string }>(
          `/payments/${encodeURIComponent(attemptId)}/cancel`,
          {
            method: 'POST',
            headers: { 'Idempotency-Key': idempotencyKey },
          },
          session,
        ),
      );
    },
    async getRefund(refundId, session) {
      return resultOf(async () => {
        const refund = await api<ApiRefund>(
          `/refunds/${encodeURIComponent(refundId)}`,
          {},
          session,
        );
        return {
          id: refund.id,
          bookingId: refund.bookingId,
          amountVnd: refund.amount,
          currency: refund.currency,
          reason: refund.reason,
          createdAt: refund.createdAt,
          state: mapRefundStatus(refund.status),
          idempotencyKey: refund.refundReference,
        } satisfies Refund;
      });
    },
    async listRefunds(bookingId, session) {
      return resultOf(async () => {
        const query = new URLSearchParams({ bookingId, page: '0', size: '100' });
        const response = await api<{ items: ApiRefund[] }>(
          `/refunds?${query.toString()}`,
          {},
          session,
        );
        return response.items.map((refund): Refund => ({
          id: refund.id,
          bookingId: refund.bookingId,
          amountVnd: refund.amount,
          currency: refund.currency,
          reason: refund.reason,
          createdAt: refund.createdAt,
          state: mapRefundStatus(refund.status),
          idempotencyKey: refund.refundReference,
        }));
      });
    },
    async releaseHold({ holdId }) {
      return resultOf(async () => {
        await api<void>(`/seat-holds/${encodeURIComponent(holdId)}`, {
          method: 'DELETE',
          headers: { 'Idempotency-Key': `mobile-release-${holdId}` },
        });
      });
    },
    async quoteCancellation({ ticketIds, session }) {
      return resultOf(async () => {
        const firstTicketId = ticketIds[0];
        if (!firstTicketId)
          throw Object.assign(new Error('Cần chọn ít nhất một vé để hủy.'), {
            code: 'validation' as const,
          });
        const first = await api<ApiTicket>(
          `/tickets/${encodeURIComponent(firstTicketId)}`,
          {},
          session,
        );
        const booking = await api<ApiBooking>(
          `/bookings/${encodeURIComponent(first.bookingId)}`,
          {},
          session,
        );
        const preview = await api<{
          previewId: string;
          ticketIds: string[];
          policyVersion: string;
          fee: number;
          refundAmount: number;
          expiresAt: string;
        }>(
          `/bookings/${encodeURIComponent(booking.id)}/cancellation-preview`,
          {
            method: 'POST',
            headers: {
              'Idempotency-Key': `cancel-preview-${booking.id}-${booking.rowVersion}-${[...ticketIds].sort().join('-')}`,
            },
            body: JSON.stringify({ ticketIds }),
          },
          session,
        );
        cancellationContext.set(preview.previewId, {
          bookingId: booking.id,
          version: booking.rowVersion,
        });
        return {
          id: preview.previewId,
          bookingId: booking.id,
          ticketIds: preview.ticketIds,
          policyVersion: preview.policyVersion,
          refundVnd: preview.refundAmount,
          feeVnd: preview.fee,
          version: booking.rowVersion,
        } satisfies CancellationQuote;
      });
    },
    async cancelTickets({ quoteId, version, session, idempotencyKey }) {
      const context = cancellationContext.get(quoteId);
      if (!context)
        return failure(
          'expired',
          'Không còn thông tin booking của báo giá hủy. Hãy tạo lại báo giá.',
        );
      if (context.version !== version)
        return failure(
          'conflict',
          'Booking đã thay đổi sau khi báo giá. Hãy tải lại báo giá hủy vé.',
        );
      return resultOf(async () => {
        const accepted = await api<{ operationId: string; status: string }>(
          `/bookings/${encodeURIComponent(context.bookingId)}/cancel`,
          {
            method: 'POST',
            headers: { 'Idempotency-Key': idempotencyKey },
            body: JSON.stringify({
              previewId: quoteId,
              reason: 'CUSTOMER_REQUEST',
              expectedVersion: context.version,
            }),
          },
          session,
        );
        return {
          id: '',
          operationId: accepted.operationId,
          quoteId,
          state: 'pending',
          idempotencyKey,
        } satisfies Refund;
      });
    },
    async getAssignedTrips(session) {
      return resultOf(async () => {
        const assignments = await api<Array<{ tripId: string; active: boolean }>>(
          '/driver/assignments',
          {},
          session,
        );
        const ids = [...new Set(assignments.filter(a => a.active).map(a => a.tripId))];
        if (!ids.length) return [];
        const [trips, plates] = await Promise.all([loadTripDetails(ids, session), driverPlates(session)]);
        const byId = new Map(trips.map(trip => [trip.id, trip]));
        return ids.flatMap(id => {
          const trip = byId.get(id);
          return trip ? [{ ...trip, plateNumber: plates.get(id) }] : [];
        });
      });
    },
    async getAssignedTrip(id, session) {
      const assignments = await resultOf(() =>
        api<Array<{ tripId: string; active: boolean }>>('/driver/assignments', {}, session),
      );
      if (!assignments.ok) return assignments;
      if (!assignments.value.some((item) => item.active && item.tripId === id))
        return failure(
          'forbidden',
          'Chuyến này không được phân công cho tài khoản Driver.',
        );
      const trip = await getTrip(id, session);
      if (!trip.ok) return trip;
      return resultOf(async () => ({ ...trip.value, plateNumber: (await driverPlates(session)).get(id) }));
    },
    async getDriverAccount(session) {
      return resultOf(async () => {
        const user = await api<{ id: string; fullName: string; phone: string; email?: string }>(
          '/users/me/',
          {},
          session,
        );
        return {
          id: user.id,
          displayName: user.fullName,
          phone: user.phone,
          email: user.email,
        } satisfies DriverAccount;
      });
    },
    async getManifest(tripId, session) {
      return resultOf(async () => {
        const manifest = await api<{
          passengers: Array<{
            ticketId: string;
            passengerName: string;
            seatCode: string;
            pickupStopId?: string;
            pickupStopName: string;
            status: string;
          }>;
        }>(`/operator/trips/${encodeURIComponent(tripId)}/manifest`, {}, session);
        return manifest.passengers.map((row): ManifestEntry => ({
          ticketId: row.ticketId,
          passengerName: row.passengerName,
          seatId: row.seatCode,
          pickupStopId: row.pickupStopId ?? row.pickupStopName,
          pickupStopName: row.pickupStopName,
          checkedIn: row.status === 'CHECKED_IN',
          status:
            row.status === 'CANCELLED'
              ? 'cancelled'
              : row.status === 'REFUNDED'
                ? 'refunded'
                : row.status === 'USED' ? 'used' : row.status === 'CHECKED_IN'
                  ? 'checkedIn'
                  : 'issued',
        }));
      });
    },
    async validateTicket(tripId, scannedToken, session) {
      return resultOf(() => api<{valid: boolean; reasonCode?: string | null; ticket?: ApiTicket | null}>(
        '/tickets/validate',
        { method: 'POST', body: JSON.stringify({tripId, scannedToken, expectedVersion: 0}) },
        session,
      ));
    },
    async checkIn(input) {
      const scannedToken = input.qrPayload ?? input.ticketCode ?? '';
      const ticket = input.confirmedTicket;
      if (!scannedToken || !ticket?.id || !Number.isInteger(ticket.rowVersion)) {
        return failure('validation', 'Vui lòng kiểm tra vé trước khi xác nhận.');
      }
      return resultOf(async () => {
        const request = { tripId: input.tripId, scannedToken, expectedVersion: ticket.rowVersion };
        const checked = await api<ApiTicket>(
          `/tickets/${encodeURIComponent(ticket.id)}/check-in`,
          {
            method: 'POST',
            headers: { 'Idempotency-Key': input.idempotencyKey },
            body: JSON.stringify(request),
          },
          input.session,
        );
        return {
          attemptId: checked.id,
          outcome: checked.status === 'CHECKED_IN' ? 'success' : 'unknown',
          ticketId: checked.id,
          idempotencyKey: input.idempotencyKey,
        } satisfies CheckInResult;
      });
    },
    async getCheckIn(attemptId, session) {
      return resultOf(async () => {
        const ticket = await api<ApiTicket>(
          `/tickets/${encodeURIComponent(attemptId)}`,
          {},
          session,
        );
        return {
          attemptId: ticket.id,
          outcome: ticket.status === 'CHECKED_IN' ? 'success' : 'unknown',
          ticketId: ticket.id,
          idempotencyKey: attemptId,
        } satisfies CheckInResult;
      });
    },
    async transitionTrip(input) {
      return resultOf(async () =>
        mapTrip(
          await api<ApiTrip>(
            `/operator/trips/${encodeURIComponent(input.tripId)}/status-transitions`,
            {
              method: 'POST',
              headers: { 'Idempotency-Key': input.idempotencyKey },
              body: JSON.stringify({
                targetStatus: apiTripStatus(input.to),
                expectedVersion: input.version,
              }),
            },
            input.session,
          ),
        ),
      );
    },
  };

  const methods = new Set<PropertyKey>(Reflect.ownKeys(implementations));
  return new Proxy({} as TravelRepository, {
    get(_target, property) {
      if (property === 'kind') return 'http';
      if (methods.has(property)) return implementations[property as keyof TravelRepository];
      if (typeof property === 'string') return () => Promise.resolve(unsupported(property));
      return undefined;
    },
  });
}
