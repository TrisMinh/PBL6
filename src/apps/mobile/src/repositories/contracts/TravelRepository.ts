import type {
  BookingDraft,
  BookingReview,
  CreatedBooking,
  CancellationQuote,
  CheckInResult,
  DriverAccount,
  ManifestEntry,
  NotificationPage,
  OperationKind,
  OperationRecord,
  Passenger,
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

export type TicketScope = 'all' | 'upcoming' | 'past';
export interface TicketPage {
  items: Ticket[];
  totalElements: number;
  totalPages: number;
  upcomingCount: number;
  pastCount: number;
}

export interface AccountPreferences {
  province: string;
  journey: boolean;
  reminder: boolean;
  offers: boolean;
}

export interface AccountProfile {
  accountId: string;
  fullName: string;
  email?: string;
  phone?: string;
  rowVersion?: number;
  preferences?: AccountPreferences;
  avatarUri?: string;
  dateOfBirth?: string;
}

export interface TravelRepository {
  savePreferences?(session: Session, changes: Partial<AccountPreferences>): Promise<Result<AccountPreferences>>;
  getAccountProfile(session: Session): Promise<Result<AccountProfile>>;
  updateAccountProfile(
    session: Session,
    input: { fullName?: string; expectedVersion?: number; email?: string; phone?: string; dateOfBirth?: string },
  ): Promise<Result<AccountProfile>>;
  updateAccountAvatar(session: Session, avatarUri: string): Promise<Result<AccountProfile>>;
  changePassword(
    session: Session,
    currentPassword: string,
    newPassword: string,
  ): Promise<Result<void>>;
  readonly kind: 'mock' | 'http';
  initialize(): Promise<Result<void>>;
  login(input: { identifier: string; password: string }): Promise<Result<Session>>;
  register(input: {
    fullName: string;
    phone?: string;
    email?: string;
    password: string;
  }): Promise<Result<Session>>;
  requestRegistration(input: {
    fullName: string;
    phone?: string;
    email?: string;
    password: string;
  }): Promise<Result<Session | RegistrationChallenge>>;
  verifyRegistration(challengeId: string, code: string): Promise<Result<Session>>;
  resendVerification(email: string): Promise<Result<{ operationId: string }>>;
  requestPasswordReset(email: string): Promise<Result<{ operationId: string }>>;
  resetPassword(input: { challengeId: string; code: string; newPassword: string }): Promise<Result<void>>;
  logout(session: Session): Promise<void>;
  validateSession(session: Session): Promise<Result<Session>>;
  listRoutes?(): Promise<Result<Array<{ origin: string; destination: string; tripCount: number }>>>;
  search(input: SearchInput): Promise<Result<Trip[]>>;
  getTripsByIds?(ids: string[]): Promise<Result<Trip[]>>;
  getTrip(tripId: string): Promise<Result<Trip>>;
  getSeats(tripId: string, session?: Session): Promise<Result<Seat[]>>;
  holdSeats(input: {
    tripId: string;
    seatIds: string[];
    guestSessionId: string;
    idempotencyKey: string;
    pickupStopId?: string;
    dropoffStopId?: string;
  }): Promise<Result<SeatHold>>;
  replaceHold(input: {
    holdId: string;
    seatIds: string[];
    version: number;
    guestSessionId: string;
    idempotencyKey: string;
  }): Promise<Result<SeatHold>>;
  releaseHold(input: { holdId: string; guestSessionId: string }): Promise<Result<void>>;
  revalidateHold(input: { holdId: string; version: number }): Promise<Result<SeatHold>>;
  createBookingDraft(input: {
    holdId: string;
    guestSessionId: string;
    idempotencyKey: string;
  }): Promise<Result<BookingDraft>>;
  claimBookingDraft(input: {
    draftId: string;
    guestSessionId: string;
    holdVersion: number;
    session: Session;
  }): Promise<Result<BookingDraft>>;
  savePassengers(input: {
    draftId: string;
    passengers: Passenger[];
    session: Session;
  }): Promise<Result<BookingReview>>;
  createBooking(input: {
    holdId: string;
    contact: { fullName: string; email: string; phone: string };
    passengers: Array<{ seatId: string; fullName: string; phone?: string; pickupStopId: string; dropoffStopId: string }>;
    expectedTotal: number;
    paymentChannel: 'PREPAID' | 'PAY_LATER';
    session: Session;
    idempotencyKey: string;
  }): Promise<Result<CreatedBooking>>;
  getBookingReview(draftId: string, session: Session): Promise<Result<BookingReview>>;
  createPayment(input: {
    draftId: string;
    session: Session;
    idempotencyKey: string;
  }): Promise<Result<PaymentAttempt>>;
  getPayment(attemptId: string, session: Session): Promise<Result<PaymentAttempt>>;
  reconcilePayment(attemptId: string, session: Session): Promise<Result<PaymentAttempt>>;
  cancelPayment(attemptId: string, session: Session, idempotencyKey: string): Promise<Result<{ operationId: string; status: string }>>;
  getTicketPage?(session: Session, scope: TicketScope, page: number): Promise<Result<TicketPage>>;
  getBookingTickets?(session: Session, bookingId: string): Promise<Result<Ticket[]>>;
  getTickets(session: Session): Promise<Result<Ticket[]>>;
  listNotifications(session: Session, input?: { cursor?: string; limit?: number }): Promise<Result<NotificationPage>>;
  markNotificationRead(session: Session, notificationId: string): Promise<Result<void>>;
  getTicket(ticketId: string, session: Session): Promise<Result<Ticket>>;
  lookupTicket(
    input: { code: string; phone: string } | { qrPayload: string },
  ): Promise<Result<Ticket>>;
  quoteCancellation(input: {
    ticketIds: string[];
    session: Session;
  }): Promise<Result<CancellationQuote>>;
  cancelTickets(input: {
    quoteId: string;
    version: number;
    session: Session;
    idempotencyKey: string;
  }): Promise<Result<Refund>>;
  getRefund(refundId: string, session: Session): Promise<Result<Refund>>;
  listRefunds(bookingId: string, session: Session): Promise<Result<Refund[]>>;
  getAssignedTrips(session: Session): Promise<Result<Trip[]>>;
  getAssignedTrip(tripId: string, session: Session): Promise<Result<Trip>>;
  getDriverAccount(session: Session): Promise<Result<DriverAccount>>;
  getManifest(tripId: string, session: Session): Promise<Result<ManifestEntry[]>>;
  validateTicket?(tripId: string, token: string, session: Session): Promise<Result<{
    valid: boolean;
    reasonCode?: string | null;
    ticket?: { id: string; rowVersion: number; tripId: string } | null;
  }>>;
  checkIn(input: {
    confirmedTicket?: { id: string; rowVersion: number };
    tripId: string;
    qrPayload?: string;
    ticketCode?: string;
    session: Session;
    idempotencyKey: string;
  }): Promise<Result<CheckInResult>>;
  getCheckIn(attemptId: string, session: Session): Promise<Result<CheckInResult>>;
  transitionTrip(input: {
    tripId: string;
    to: TripStatus;
    version: number;
    session: Session;
    idempotencyKey: string;
  }): Promise<Result<Trip>>;
  getOperation(input: {
    kind: OperationKind;
    idempotencyKey: string;
    session: Session;
  }): Promise<Result<OperationRecord>>;
}
