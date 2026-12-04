import { SEARCH_TRIPS } from '../search/searchModel';
import React, { useEffect, useReducer, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LoginScreen } from '../auth/LoginScreen';
import { useSession } from '../auth/useSession';
import { CustomerBottomNav, type CustomerTab } from '../../shared/components/CustomerBottomNav';
import {
  bookingReducer,
  INITIAL_BOOKING,
  validatePassengers,
  type BookingStage,
  type BookingState,
} from './bookingModel';
import { saveDemoTicket } from './demoTicketRepository';
import { bookingStyles as s } from './booking.styles';
import { bookingAssets as a } from './bookingAssets';
import { BookingBackground, BookingHeader } from './BookingShared';
import { SeatMapScreen } from './SeatMapScreen';
import { PassengerScreen } from './PassengerScreen';
import { BookingReviewScreen } from './BookingReviewScreen';
import { PaymentScreen } from './PaymentScreen';
import { TicketScreen } from './TicketScreen';
import type { SearchTrip } from '../search/searchModel';
import type { Ticket } from '../../domain/types';
import { useAppDependencies } from '../../app/providers/AppProviders';
import { getTicketPassengerInfo, saveTicketPassengerInfo } from './ticketPassengerStorage';
export function BookingFlowScreen({
  onBack,
  onNavigate,
  reviewStage,
  tripId,
  trip,
}: {
  onBack: () => void;
  onNavigate?: (tab: CustomerTab) => void;
  reviewStage?: BookingStage;
  tripId?: string;
  trip?: SearchTrip;
}): React.ReactElement {
  const { session } = useSession();
  const { repository } = useAppDependencies();
  const isFocused = useIsFocused();
  const usesApiTrip =
    repository.kind === 'http' &&
    !!tripId &&
    !!trip &&
    !SEARCH_TRIPS.some((item) => item.id === tripId);
  const [now, setNow] = useState(Date.now);
  const [apiBusy, setApiBusy] = useState(false);
  const [ownBookedTickets, setOwnBookedTickets] = useState<Ticket[]>([]);
  const ownBookedSeatIds = ownBookedTickets.map((ticket) => ticket.seatId);
  const ownTicketsRequestId = useRef(0);
  const apiBusyRef = useRef(false);
  const operationKeys = useRef<Record<string, string>>({});
  const [state, dispatch] = useReducer(bookingReducer, undefined, (): BookingState =>
    reviewStage
      ? {
          ...INITIAL_BOOKING,
          ...(usesApiTrip ? { apiSeats: [] } : {}),
          trip: trip ?? SEARCH_TRIPS.find((t) => t.id === tripId),
          pickup:
            trip?.pickup ??
            SEARCH_TRIPS.find((t) => t.id === tripId)?.pickup ??
            INITIAL_BOOKING.pickup,
          dropoff:
            trip?.dropoff ??
            SEARCH_TRIPS.find((t) => t.id === tripId)?.dropoff ??
            INITIAL_BOOKING.dropoff,
          pickupStopId: trip?.pickupStopOptions?.[0]?.id,
          dropoffStopId: trip?.dropoffStopOptions?.at(-1)?.id,
          stage: usesApiTrip && !session ? 'login' : reviewStage,
          seats: tripId && tripId !== 'NK118' ? [] : ['B01', 'B02'],
          expiresAt: Date.now() + 600000,
          passengers: {
            B01: { fullName: 'Nguyễn Minh Anh', phone: '0900000218' },
            B02: { fullName: 'Trần Gia Huy', phone: '0900000762' },
          },
        }
      : {
          ...INITIAL_BOOKING,
          ...(usesApiTrip ? { apiSeats: [] } : {}),
          trip: trip ?? SEARCH_TRIPS.find((t) => t.id === tripId),
          pickupStopId: trip?.pickupStopOptions?.[0]?.id,
          dropoffStopId: trip?.dropoffStopOptions?.at(-1)?.id,
          stage: usesApiTrip && !session ? 'login' : INITIAL_BOOKING.stage,
        },
  );
  useEffect(() => {
    console.warn('[seatmap] effect state', {
      isFocused,
      usesApiTrip,
      hasTripId: !!tripId,
      hasSession: !!session,
    });
    // Native-stack can mount a route just before it reports focus. Start the
    // initial request on mount, and re-run it when this route becomes focused.
    if (!usesApiTrip || !tripId) return;
    if (!session || session.role !== 'customer') {
      dispatch({ type: 'stage', stage: 'login' });
      return;
    }
    let active = true;
    const ownTicketsRequest = ++ownTicketsRequestId.current;
    setOwnBookedTickets([]);
    void repository
      .getTickets(session)
      .then((result) => {
        if (!active || ownTicketsRequest !== ownTicketsRequestId.current || !result.ok) return;
        setOwnBookedTickets(
          result.value.filter(
            (ticket) =>
              ticket.tripId === tripId &&
              (ticket.status === 'issued' || ticket.status === 'checkedIn'),
          ),
        );
      })
      .catch(() => undefined);
    console.warn('[seatmap] requesting seats', {
      tripId,
      role: session.role,
      sessionId: session.sessionId,
    });
    const timeout = setTimeout(() => {
      if (active)
        dispatch({
          type: 'api-seats-failed',
          message: 'Tải sơ đồ ghế quá thời gian chờ. Vui lòng quay lại và thử lại.',
        });
    }, 12000);
    void repository
      .getSeats(tripId, session)
      .then((result) => {
        if (!active) return;
        clearTimeout(timeout);
        console.warn('[seatmap] seat request completed', {
          ok: result.ok,
          count: result.ok ? result.value.length : 0,
          error: result.ok ? undefined : result.message,
        });
        if (result.ok) dispatch({ type: 'api-seats-loaded', seats: result.value });
        else dispatch({ type: 'api-seats-failed', message: result.message });
      })
      .catch((error: unknown) => {
        clearTimeout(timeout);
        console.warn('[seatmap] seat request rejected', error);
        if (active)
          dispatch({
            type: 'api-seats-failed',
            message: error instanceof Error ? error.message : 'Không tải được sơ đồ ghế.',
          });
      });
    return () => {
      active = false;
    };
  }, [repository, tripId, usesApiTrip, isFocused, session?.sessionId, session?.accessToken]);
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);
  useEffect(() => {
    if (state.stage === 'ticket' && session?.role === 'customer' && !reviewStage && !usesApiTrip)
      saveDemoTicket(session.accountId, state, now);
  }, [state, session, reviewStage, now, usesApiTrip]);
  function back(): void {
    if (state.stage === 'ticket') {
      if (onNavigate) onNavigate('tickets');
      else onBack();
      return;
    }
    if (state.stage === 'seats') {
      onBack();
      return;
    }
    if (usesApiTrip && state.stage === 'qr' && state.apiBookingId) {
      dispatch({
        type: 'api-error',
        message:
          'Booking đã được tạo ở backend và không thể sửa thông tin hành khách tại bước thanh toán.',
      });
      return;
    }
    if (usesApiTrip && state.stage === 'passengers' && state.apiHold && session) {
      void repository.releaseHold({ holdId: state.apiHold.id, guestSessionId: session.sessionId });
      dispatch({ type: 'api-clear-hold' });
    }
    dispatch({
      type: 'stage',
      stage:
        state.stage === 'passengers' || state.stage === 'login'
          ? 'seats'
          : state.stage === 'review'
            ? 'passengers'
            : state.stage === 'qr'
              ? 'passengers'
              : 'qr',
    });
  }
  const nextIdempotencyKey = (name: string, renew = false): string => {
    if (renew || !operationKeys.current[name]) {
      operationKeys.current[name] = `${name}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
    return operationKeys.current[name] ?? `${name}-${Date.now()}`;
  };

  async function openOwnedTicket(seatId: string): Promise<void> {
    if (!session || apiBusyRef.current) return;
    const ticket = ownBookedTickets.find((item) => item.seatId === seatId);
    if (!ticket) return;
    apiBusyRef.current = true;
    setApiBusy(true);
    try {
      const result = await repository.getTicket(ticket.id, session);
      if (!result.ok) throw new Error(result.message);
      const bookingTickets = ownBookedTickets.filter(
        (item) => item.bookingId === result.value.bookingId,
      );
      const tickets = bookingTickets.some((item) => item.id === result.value.id)
        ? bookingTickets
        : [...bookingTickets, result.value];
      const passengerInfo = await getTicketPassengerInfo(session.accountId, result.value.bookingId);
      const enriched = tickets.map((item) => {
        const passenger = passengerInfo.find((entry) => entry.seatId === item.seatId);
        return passenger
          ? { ...item, passengerName: passenger.fullName, bookingPhone: passenger.phone }
          : item;
      });
      dispatch({ type: 'api-booking-created', bookingId: result.value.bookingId });
      dispatch({ type: 'api-tickets-loaded', tickets: enriched });
    } catch (error) {
      dispatch({
        type: 'api-error',
        message: error instanceof Error ? error.message : 'Không tải được chi tiết vé.',
      });
    } finally {
      apiBusyRef.current = false;
      setApiBusy(false);
    }
  }

  async function createApiPayment(bookingId: string, renew = false): Promise<void> {
    if (!session || apiBusyRef.current) return;
    apiBusyRef.current = true;
    setApiBusy(true);
    try {
      const result = await repository.createPayment({
        draftId: bookingId,
        session,
        idempotencyKey: nextIdempotencyKey('payment', renew),
      });
      if (!result.ok) throw new Error(result.message);
      if (
        result.value.providerAction?.type !== 'FORM_POST' ||
        !result.value.providerAction.actionUrl
      ) {
        throw new Error('Backend chưa trả về thông tin checkout SePay hợp lệ.');
      }
      dispatch({ type: 'api-payment-created', bookingId, payment: result.value });
    } catch (error) {
      dispatch({
        type: 'api-error',
        message: error instanceof Error ? error.message : 'Không tạo được giao dịch thanh toán.',
      });
    } finally {
      apiBusyRef.current = false;
      setApiBusy(false);
    }
  }

  async function continuePassengers(): Promise<void> {
    const error = validatePassengers(state.seats, state.passengers);
    if (error) {
      dispatch({ type: 'error', message: error });
      return;
    }
    if (!usesApiTrip && (!state.expiresAt || Date.now() >= state.expiresAt)) {
      dispatch({ type: 'error', message: 'Thời gian giữ ghế đã hết. Vui lòng chọn lại.' });
      return;
    }
    if (!reviewStage && session?.role !== 'customer') {
      dispatch({ type: 'stage', stage: 'login' });
      return;
    }
    if (usesApiTrip) {
      if (!session || !tripId || !state.trip) {
        dispatch({ type: 'api-error', message: 'Cần đăng nhập để tạo booking với backend.' });
        return;
      }
      if (apiBusyRef.current) return;
      apiBusyRef.current = true;
      setApiBusy(true);
      try {
        let hold = state.apiHold;
        if (hold) {
          const refreshed = await repository.revalidateHold({
            holdId: hold.id,
            version: hold.version,
          });
          if (!refreshed.ok) throw new Error(refreshed.message);
          hold = refreshed.value;
          dispatch({ type: 'api-hold-created', hold });
        } else {
          const selectedSeats = state.seats.map((label) =>
            state.apiSeats?.find((seat) => seat.label === label),
          );
          if (selectedSeats.some((seat) => !seat))
            throw new Error('Không tìm thấy mã ghế từ backend. Hãy tải lại sơ đồ ghế.');
          const pickupStopId = state.pickupStopId ?? state.trip.pickupStopOptions?.[0]?.id;
          const dropoffStopId = state.dropoffStopId ?? state.trip.dropoffStopOptions?.at(-1)?.id;
          if (!pickupStopId || !dropoffStopId)
            throw new Error('Chuyến này chưa có điểm đón/trả hợp lệ từ backend.');
          const held = await repository.holdSeats({
            tripId,
            seatIds: selectedSeats.map((seat) => seat!.id),
            guestSessionId: session.sessionId,
            idempotencyKey: nextIdempotencyKey('hold'),
            pickupStopId,
            dropoffStopId,
          });
          if (!held.ok) throw new Error(held.message);
          hold = held.value;
          dispatch({ type: 'api-hold-created', hold });
        }

        dispatch({ type: 'stage', stage: 'review' });
      } catch (error) {
        dispatch({
          type: 'api-error',
          message: error instanceof Error ? error.message : 'Không tạo được booking.',
        });
      } finally {
        apiBusyRef.current = false;
        setApiBusy(false);
      }
      return;
    }
    dispatch({ type: 'stage', stage: 'review' });
  }

  async function payFromReview(): Promise<void> {
    if (!usesApiTrip) {
      dispatch({ type: 'stage', stage: 'qr' });
      return;
    }
    if (!session || !state.trip || !tripId || apiBusyRef.current) return;
    apiBusyRef.current = true;
    setApiBusy(true);
    try {
      let hold = state.apiHold;
      if (!hold) throw new Error('Ghế đã hết thời gian giữ. Vui lòng quay lại chọn ghế.');
      const refreshed = await repository.revalidateHold({ holdId: hold.id, version: hold.version });
      if (!refreshed.ok) throw new Error(refreshed.message);
      hold = refreshed.value;
      dispatch({ type: 'api-hold-created', hold });

      let bookingId = state.apiBookingId;
      if (!bookingId) {
        const profile = await repository.getAccountProfile(session);
        if (!profile.ok) throw new Error(profile.message);
        const contact = {
          fullName: profile.value.fullName,
          email: profile.value.email?.trim() ?? '',
          phone: profile.value.phone?.trim() ?? '',
        };
        if (!contact.email || !contact.phone)
          throw new Error('Hồ sơ tài khoản cần có email và số điện thoại trước khi đặt vé.');
        const selectedSeats = state.seats.map((label) =>
          state.apiSeats?.find((seat) => seat.label === label),
        );
        const pickupStopId = state.pickupStopId ?? state.trip.pickupStopOptions?.[0]?.id;
        const dropoffStopId = state.dropoffStopId ?? state.trip.dropoffStopOptions?.at(-1)?.id;
        if (!pickupStopId || !dropoffStopId || selectedSeats.some((seat) => !seat))
          throw new Error('Thông tin ghế hoặc điểm đón/trả không hợp lệ.');
        const created = await repository.createBooking({
          holdId: hold.id,
          contact,
          passengers: state.seats.map((label, index) => ({
            seatId: selectedSeats[index]!.id,
            fullName: state.passengers[label]?.fullName ?? '',
            phone: state.passengers[label]?.phone,
            pickupStopId,
            dropoffStopId,
          })),
          expectedTotal: hold.totalVnd ?? state.trip.fare * state.seats.length,
          paymentChannel: 'PREPAID',
          session,
          idempotencyKey: nextIdempotencyKey('booking'),
        });
        if (!created.ok) throw new Error(created.message);
        bookingId = created.value.id;
        dispatch({ type: 'api-booking-created', bookingId });
      }
      await saveTicketPassengerInfo(
        session.accountId,
        bookingId,
        state.seats.map((seatId) => ({
          seatId,
          fullName: state.passengers[seatId]?.fullName ?? '',
          phone: state.passengers[seatId]?.phone ?? '',
        })),
      ).catch(() => undefined);
      apiBusyRef.current = false;
      setApiBusy(false);
      await createApiPayment(bookingId);
    } catch (error) {
      dispatch({
        type: 'api-error',
        message: error instanceof Error ? error.message : 'Không thể bắt đầu thanh toán.',
      });
    } finally {
      apiBusyRef.current = false;
      setApiBusy(false);
    }
  }

  async function refreshApiPayment(): Promise<void> {
    if (!session || !state.apiPayment) return;
    const result = await repository.getPayment(state.apiPayment.id, session);
    if (!result.ok) {
      dispatch({ type: 'api-error', message: result.message });
      return;
    }
    dispatch({ type: 'api-payment-updated', payment: result.value });
  }
  async function reconcileApiPayment(): Promise<void> {
    if (!session || !state.apiPayment) return;
    const result = await repository.reconcilePayment(state.apiPayment.id, session);
    if (!result.ok) {
      dispatch({ type: 'api-error', message: result.message });
      return;
    }
    dispatch({ type: 'api-payment-updated', payment: result.value });
  }
  async function viewApiTickets(): Promise<void> {
    if (!session || !state.apiBookingId || !state.apiPayment || apiBusyRef.current) return;
    apiBusyRef.current = true;
    setApiBusy(true);
    try {
      const payment = await repository.getPayment(state.apiPayment.id, session);
      if (!payment.ok) throw new Error(payment.message);
      dispatch({ type: 'api-payment-updated', payment: payment.value });
      if (payment.value.state !== 'succeeded') {
        throw new Error('SePay chưa xác nhận thanh toán thành công.');
      }
      const tickets = await repository.getTickets(session);
      if (!tickets.ok) throw new Error(tickets.message);
      const issued = tickets.value.filter((ticket) => ticket.bookingId === state.apiBookingId);
      if (!issued.length)
        throw new Error('Chưa tìm thấy vé đã phát hành cho booking này. Hãy thử lại sau ít giây.');
      const passengerInfo = await getTicketPassengerInfo(session.accountId, state.apiBookingId);
      const issuedWithPassengerInfo = issued.map((ticket) => {
        const passenger = passengerInfo.find((entry) => entry.seatId === ticket.seatId);
        return passenger
          ? { ...ticket, passengerName: passenger.fullName, bookingPhone: passenger.phone }
          : ticket;
      });
      const ownedIssued = issuedWithPassengerInfo.filter(
        (ticket) =>
          ticket.tripId === tripId && (ticket.status === 'issued' || ticket.status === 'checkedIn'),
      );
      ownTicketsRequestId.current += 1;
      setOwnBookedTickets((current) => [
        ...current.filter((ticket) => ticket.bookingId !== state.apiBookingId),
        ...ownedIssued,
      ]);
      dispatch({ type: 'api-tickets-loaded', tickets: issuedWithPassengerInfo });
    } catch (error) {
      dispatch({
        type: 'api-error',
        message: error instanceof Error ? error.message : 'Không tải được vé đã phát hành.',
      });
    } finally {
      apiBusyRef.current = false;
      setApiBusy(false);
    }
  }
  async function cancelApiPayment(): Promise<void> {
    if (!session || !state.apiPayment || apiBusyRef.current) return;
    apiBusyRef.current = true;
    setApiBusy(true);
    const cancelled = await repository.cancelPayment(
      state.apiPayment.id,
      session,
      `mobile-cancel-payment-${state.apiPayment.id}`,
    );
    apiBusyRef.current = false;
    setApiBusy(false);
    if (!cancelled.ok) {
      dispatch({ type: 'api-error', message: cancelled.message });
      return;
    }
    await refreshApiPayment();
  }
  if (state.stage === 'login')
    return (
      <View style={{ flex: 1 }}>
        <LoginScreen
          onLoginSuccess={(role) =>
            role === 'customer'
              ? dispatch({ type: 'stage', stage: 'seats' })
              : dispatch({
                  type: 'error',
                  message: 'Vui lòng dùng tài khoản khách hàng để đặt vé.',
                })
          }
        />
        {state.error && (
          <Text accessibilityRole="alert" style={s.error}>
            {state.error}
          </Text>
        )}
      </View>
    );
  return (
    <View style={s.root}>
      {state.stage !== 'seats' && <BookingBackground />}
      <SafeAreaView edges={['left', 'right', 'bottom']} style={{ flex: 1 }}>
        <View style={s.content}>
          <BookingHeader
            title={
              state.stage === 'seats'
                ? 'Chọn ghế'
                : state.stage === 'passengers'
                  ? 'Hành khách'
                  : state.stage === 'review'
                    ? 'Xác nhận thông tin'
                    : state.stage === 'ticket'
                      ? 'Vé điện tử'
                      : 'Thanh toán'
            }
            onBack={back}
            blue={state.stage !== 'seats'}
            showBack={state.stage !== 'qr'}
            status={
              state.stage === 'ticket'
                ? a.ticketCheck
                : state.stage === 'passengers'
                  ? undefined
                  : a.shield
            }
          />
          {state.stage === 'seats' ? (
            <SeatMapScreen
              state={state}
              dispatch={dispatch}
              now={now}
              ownBookedSeatIds={ownBookedSeatIds}
              onOpenOwnedTicket={(seatId) => void openOwnedTicket(seatId)}
              onContinue={() =>
                dispatch({
                  type: 'continue',
                  authenticated: !!reviewStage || session?.role === 'customer',
                  now: Date.now(),
                })
              }
            />
          ) : state.stage === 'passengers' ? (
            <PassengerScreen
              state={state}
              dispatch={dispatch}
              now={now}
              onContinue={continuePassengers}
            />
          ) : state.stage === 'ticket' ? (
            <TicketScreen state={state} onReturnToList={() => onNavigate?.('tickets')} />
          ) : state.stage === 'review' ? (
            <BookingReviewScreen
              state={state}
              busy={apiBusy}
              onBack={back}
              onPay={() => void payFromReview()}
            />
          ) : (
            <PaymentScreen
              state={state}
              now={now}
              apiMode={usesApiTrip}
              apiBusy={apiBusy}
              apiError={state.error}
              apiPayment={state.apiPayment}
              onRefreshApiPayment={refreshApiPayment}
              onReconcileApiPayment={reconcileApiPayment}
              onRetryApiPayment={() =>
                state.apiBookingId && void createApiPayment(state.apiBookingId, true)
              }
              onCancelApiPayment={cancelApiPayment}
              onCheckoutReturned={() => void reconcileApiPayment()}
              onBackToTickets={() => (onNavigate ? onNavigate('tickets') : onBack())}
              onViewTicket={viewApiTickets}
              onReported={() => dispatch({ type: 'reported-transfer' })}
              onConfirmed={() => dispatch({ type: 'confirmed', now: Date.now() })}
              onBackToQr={() => dispatch({ type: 'stage', stage: 'qr' })}
            />
          )}
          {state.stage === 'ticket' && (
            <View style={s.footerNav}>
              <CustomerBottomNav active="tickets" onNavigate={onNavigate} />
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}
