import { CancellationFlow } from '../cancellation/CancellationFlow';
import { ApiCancellationFlow } from '../cancellation/ApiCancellationFlow';
import { useSession } from '../auth/useSession';
import { updateDemoBooking } from './demoTicketRepository';
import { bookingTrip } from './bookingModel';
import { AppNotice, type AppNoticeValue } from '../../shared/components/AppNotice';
import React, { useEffect, useRef, useState } from 'react';
import { DownloadableTicket } from './DownloadableTicket';
import { saveTicketImage } from './ticketExport';
import { PrimaryButton } from './BookingShared';
import { ActivityIndicator, Image, Modal, ScrollView, Text, View } from 'react-native';
import { bookingStyles as s } from './booking.styles';
import { bookingAssets as a } from './bookingAssets';
import { type BookingState } from './bookingModel';
import { TripHeading } from './BookingShared';
import { LocalQr } from './LocalQr';
import { tripDisplayCode } from '../search/searchModel';
import type { Trip } from '../../domain/types';
import type { Refund } from '../../domain/types';
import { useAppDependencies } from '../../app/providers/AppProviders';
import { formatFare } from '../search/searchModel';
import { getTicketRefundAmount, saveTicketRefundAmount } from './ticketRefundStorage';

function maskPhone(phone?: string): string {
  if (!phone) return 'Chưa có số điện thoại';
  const digits = phone.replace(/\D/g, '');
  return digits.length <= 6
    ? digits
    : `${digits.slice(0, 3)}${'x'.repeat(Math.max(0, digits.length - 6))}${digits.slice(-3)}`;
}
export function TicketScreen({
  state: incomingState,
  onReturnToList,
  cancellationEligible = true,
  apiTrip,
  onTicketsUpdated,
}: {
  state: BookingState;
  onReturnToList?: () => void;
  cancellationEligible?: boolean;
  apiTrip?: Trip;
  onTicketsUpdated?: () => void;
}): React.ReactElement {
  const { session } = useSession();
  const { repository } = useAppDependencies();
  const [apiRefund, setApiRefund] = useState<Refund | null>(null);
  const [apiRefundAmountVnd, setApiRefundAmountVnd] = useState<number | null>(null);
  const [state, setState] = useState(incomingState);
  const [cancelling, setCancelling] = useState(false);
  const activeSeats = state.seats.filter((id) => !state.cancelledSeats?.includes(id));
  const activeState = { ...state, seats: activeSeats };
  const [notice, setNotice] = useState<AppNoticeValue | null>(null);
  const ticketRef = useRef<View>(null);
  const qrRef = useRef<View>(null);
  const [saving, setSaving] = useState(false);
  const [apiCancelling, setApiCancelling] = useState(false);
  const channel = incomingState.apiTickets?.[0]?.paymentChannel;
  const hasCancelledApiTicket = channel !== 'PAY_LATER' && Boolean(
    incomingState.apiTickets?.some(
      (ticket) => ticket.status === 'cancelled' || ticket.status === 'refunded',
    ),
  );
  useEffect(() => {
    const bookingId = incomingState.apiBookingId;
    if (!session || !bookingId || !hasCancelledApiTicket) return;
    let active = true;
    void getTicketRefundAmount(session.accountId, bookingId).then((amount) => {
      if (active && amount !== null) setApiRefundAmountVnd(amount);
    });
    return () => {
      active = false;
    };
  }, [session, incomingState.apiBookingId, hasCancelledApiTicket]);
  useEffect(() => {
    const bookingId = incomingState.apiBookingId;
    if (
      repository.kind !== 'http' ||
      !session ||
      !bookingId ||
      !hasCancelledApiTicket ||
      apiRefund?.state === 'succeeded' ||
      apiRefund?.state === 'failed'
    ) return;
    let active = true;
    const loadRefund = async (): Promise<void> => {
      const result = await repository.listRefunds(bookingId, session);
      if (!active || !result.ok) return;
      const latest = result.value
        .filter((refund) => refund.bookingId === bookingId)
        .sort((left, right) => Date.parse(right.createdAt ?? '') - Date.parse(left.createdAt ?? ''))[0];
      setApiRefund(latest ?? null);
    };
    void loadRefund();
    const timer = setInterval(() => void loadRefund(), 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [repository, session, incomingState.apiBookingId, hasCancelledApiTicket, apiRefund?.state]);
  // Keep this in API mode even after cancellation refreshes the list to zero
  // issued tickets. The cancellation modal must remain mounted while refund
  // status is still pending; otherwise the screen falls through to demo UI.
  if (incomingState.apiBookingId && incomingState.apiTickets !== undefined) {
    const trip = bookingTrip(incomingState);
    const paymentText = channel === 'PAY_LATER' ? 'Thanh toán khi lên xe'
      : channel === 'PREPAID' ? 'Trả trước' : 'Chưa có thông tin thanh toán';
    const issuedAt = trip.departureDate ?? 'Theo lịch chuyến';
    const allTicketsCancelled =
      incomingState.apiTickets.length > 0 &&
      incomingState.apiTickets.every((ticket) => ticket.status === 'cancelled' || ticket.status === 'refunded');
    const allTicketsRefunded =
      incomingState.apiTickets.length > 0 &&
      incomingState.apiTickets.every((ticket) => ticket.status === 'refunded');
    const ticketStatusLabel = allTicketsRefunded
      ? '● Đã hoàn tiền'
      : allTicketsCancelled
        ? '● Đã hủy'
        : hasCancelledApiTicket
          ? '● Một phần vé đã hủy'
          : incomingState.apiTickets.length && incomingState.apiTickets.every((ticket) => ticket.status === 'used')
            ? '● Đã sử dụng'
            : '● Đã phát hành';
    const ticketStatusColor = allTicketsCancelled && !allTicketsRefunded ? '#B42318' : '#16864A';
    return (
      <>
        <ScrollView
          contentContainerStyle={[s.scroll, { paddingTop: 0 }]}
          testID="screen.ticket.backend"
        >
          <View style={s.ticket}>
            <TripHeading trip={trip} showDetails={false} />
            <View
              style={[
                s.issued,
                {
                  alignSelf: 'flex-start',
                  backgroundColor: ticketStatusColor === '#B42318' ? '#FDECEC' : '#E7F8EF',
                },
              ]}
            >
              <Text
                style={[
                  s.issuedText,
                  { color: ticketStatusColor },
                ]}
              >
                {ticketStatusLabel}
              </Text>
            </View>
            <View style={s.divider} />
            <View style={s.detailGrid}>
              <View style={s.detail}>
                <Text style={s.small}>Loại xe</Text>
                <Text style={s.body}>{trip.vehicle}</Text>
              </View>
              <View style={s.detail}>
                <Text style={s.small}>Khởi hành</Text>
                <Text style={s.body}>
                  {issuedAt} · {trip.departure}
                </Text>
              </View>
              <View style={s.detail}>
                <Text style={s.small}>Hành khách</Text>
                <Text style={s.body}>{incomingState.apiTickets.length} người</Text>
              </View>
              <View style={s.detail}>
                <Text style={s.small}>Ghế</Text>
                <Text style={s.body}>
                  {incomingState.apiTickets.map((ticket) => ticket.seatId).join(' · ')}
                </Text>
              </View>
            </View>
            <View style={s.divider} />
            <Text style={s.small}>HÀNH KHÁCH</Text>
            {incomingState.apiTickets.map((ticket) => (
              <React.Fragment key={ticket.id}>
                <View style={[s.passenger, { backgroundColor: '#F7F9FC', borderWidth: 0 }]}>
                  <Image source={a.person} style={{ width: 22, height: 22 }} />
                  <View style={s.flex}>
                    <Text style={s.small}>Tên hành khách</Text>
                    <Text style={s.body}>
                      {incomingState.passengers[ticket.seatId]?.fullName ??
                        ticket.passengerName ??
                        'Hành khách'}
                    </Text>
                    <Text style={s.small}>Số điện thoại</Text>
                    <Text style={s.body}>
                      {maskPhone(
                        incomingState.passengers[ticket.seatId]?.phone || ticket.bookingPhone,
                      )}
                    </Text>
                  </View>
                  <View style={s.chip}>
                    <Text style={s.chipText}>Ghế {ticket.seatId}</Text>
                  </View>
                </View>
                <View style={[s.field, { alignItems: 'center' }]}>
                  <View style={{ alignItems: 'center', flex: 1 }}>
                    <Text style={s.small}>QUÉT KHI LÊN XE</Text>
                    {ticket.qrPayload && ticket.status === 'issued' ? (
                      <LocalQr payload={ticket.qrPayload} size={150} />
                    ) : (
                      <View
                        style={[
                          s.qr,
                          {
                            width: 150,
                            height: 150,
                            alignItems: 'center',
                            justifyContent: 'center',
                          },
                        ]}
                      >
                        <Text style={[s.small, { textAlign: 'center' }]}>
                          {ticket.status === 'cancelled' || ticket.status === 'refunded'
                            ? 'Hết hiệu lực'
                            : ticket.status === 'checkedIn' || ticket.status === 'used'
                              ? 'Đã sử dụng'
                              : 'QR chưa khả dụng'}
                        </Text>
                      </View>
                    )}
                    {ticket.status === 'cancelled' || ticket.status === 'refunded' ? (
                      <Text style={[s.small, { color: '#B42318', marginTop: 4 }]}>Hết hiệu lực</Text>
                    ) : null}
                  </View>
                  <View style={[s.flex, { gap: 14 }]}>
                    <View>
                      <Text style={s.small}>Điểm đón</Text>
                      <Text style={s.body}>{apiTrip?.pickupStops.find((stop) => stop.id === ticket.journey?.pickupStopId)?.name ?? trip.pickupStopOptions?.find((stop) => stop.id === ticket.journey?.pickupStopId)?.name ?? incomingState.pickup}</Text>
                    </View>
                    <View>
                      <Text style={s.small}>Điểm trả</Text>
                      <Text style={s.body}>{apiTrip?.dropoffStops.find((stop) => stop.id === ticket.journey?.dropoffStopId)?.name ?? trip.dropoffStopOptions?.find((stop) => stop.id === ticket.journey?.dropoffStopId)?.name ?? incomingState.dropoff}</Text>
                    </View>
                  </View>
                </View>
              </React.Fragment>
            ))}
            <View style={s.divider} />
            <View style={s.field}>
              <Text style={s.body}>{paymentText}</Text>
            </View>
            {hasCancelledApiTicket ? (
              <View
                style={[
                  s.field,
                  {
                    backgroundColor: apiRefund?.state === 'succeeded' ? '#EAF8F0' : '#F6F9FF',
                    borderWidth: 0,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.small}>Số tiền hoàn</Text>
                  <Text style={s.body}>
                    {apiRefund?.amountVnd !== undefined || apiRefundAmountVnd !== null
                      ? formatFare(apiRefund?.amountVnd ?? apiRefundAmountVnd ?? 0)
                      : 'Đang cập nhật'}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {apiRefund?.state === 'succeeded' ? (
                    <Image source={a.confirmed} style={{ width: 20, height: 20 }} />
                  ) : apiRefund?.state === 'failed' ? (
                    <Text style={{ color: '#B42318', fontSize: 20, fontWeight: '700' }}>×</Text>
                  ) : (
                    <ActivityIndicator size="small" color="#246BEB" />
                  )}
                  <Text
                    style={[
                      s.body,
                      {
                        color:
                          apiRefund?.state === 'succeeded'
                            ? '#16864A'
                            : apiRefund?.state === 'failed'
                              ? '#B42318'
                              : '#246BEB',
                      },
                    ]}
                  >
                    {apiRefund?.state === 'succeeded'
                      ? 'Hoàn tất'
                      : apiRefund?.state === 'failed'
                        ? 'Thất bại'
                        : 'Đang xử lý'}
                  </Text>
                </View>
              </View>
            ) : null}
            <Text style={s.small}>Mã đặt chỗ: {incomingState.apiTickets[0]?.journey?.bookingCode ?? incomingState.apiBookingId}</Text>
          </View>
          <PrimaryButton
            testID="booking.ticket.returnList"
            label="Về danh sách vé"
            onPress={onReturnToList ?? (() => undefined)}
          />
          {incomingState.apiTickets.some((ticket) => ticket.status === 'issued') && (
            <PrimaryButton
              testID="booking.ticket.cancel"
              label="Hủy vé"
              onPress={() => setApiCancelling(true)}
            />
          )}
        </ScrollView>
        <Modal
          visible={apiCancelling}
          animationType="slide"
          onRequestClose={() => setApiCancelling(false)}
        >
          <ApiCancellationFlow
            tickets={incomingState.apiTickets.filter((ticket) => ticket.status === 'issued')}
            trip={apiTrip}
            passengers={incomingState.apiTickets.map((ticket) => ({
              seatId: ticket.seatId,
              fullName:
                incomingState.passengers[ticket.seatId]?.fullName ??
                ticket.passengerName ??
                'Hành khách',
              phone: incomingState.passengers[ticket.seatId]?.phone || ticket.bookingPhone || '',
            }))}
            onClose={() => {
              setApiCancelling(false);
              onReturnToList?.();
            }}
            onRefundUpdate={(amountVnd) => {
              if (amountVnd !== undefined) {
                setApiRefundAmountVnd(amountVnd);
                if (session && incomingState.apiBookingId) {
                  void saveTicketRefundAmount(session.accountId, incomingState.apiBookingId, amountVnd);
                }
              }
              onTicketsUpdated?.();
            }}
          />
        </Modal>
      </>
    );
  }
  async function download(kind: 'ticket' | 'qr'): Promise<void> {
    if (saving) return;
    setSaving(true);
    try {
      await saveTicketImage(kind === 'ticket' ? ticketRef : qrRef);
      setNotice({
        variant: 'success',
        title: kind === 'ticket' ? 'Vé đã sẵn sàng!' : 'Đã lưu mã QR!',
        message:
          kind === 'ticket'
            ? 'Ảnh vé và mã QR đã được lưu vào thư viện điện thoại. Bạn có thể mở lại bất cứ lúc nào.'
            : 'Mã QR đã được lưu vào thư viện. Hãy chuẩn bị mã khi lên xe nhé.',
      });
    } catch (error) {
      setNotice({
        variant: 'error',
        title: 'Chưa thể lưu ảnh',
        message: error instanceof Error ? error.message : 'Vui lòng thử lại sau.',
      });
    } finally {
      setSaving(false);
    }
  }
  const code = `${bookingTrip(state).id}-DEMO-${activeSeats.join('-')}`;
  return (
    <>
      <AppNotice notice={notice} onClose={() => setNotice(null)} successIcon={a.paymentSuccess} />
      <ScrollView
        contentContainerStyle={[s.scroll, { paddingTop: 0 }]}
        testID="screen.FIGMA-31-183"
      >
        <View style={s.ticket}>
          <TripHeading trip={bookingTrip(state)} showDetails={false} />
          <View style={s.issued}>
            <Text style={s.issuedText}>
              {!activeSeats.length
                ? 'Đã hủy'
                : state.cancelledSeats?.length
                  ? 'Đã hủy một phần'
                  : '● Đã phát hành'}
            </Text>
          </View>
          <View style={s.divider} />
          <View style={s.detailGrid}>
            <View style={s.detail}>
              <Text style={s.small}>Loại xe</Text>
              <Text style={s.body}>{bookingTrip(state).vehicle}</Text>
            </View>
            <View style={s.detail}>
              <Text style={s.small}>Khởi hành</Text>
              <Text style={s.body}>{bookingTrip(state).departureDate ?? 'Theo lịch chuyến'} · {bookingTrip(state).departure}</Text>
            </View>
            <View style={s.detail}>
              <Text style={s.small}>Hành khách</Text>
              <Text style={s.body}>{state.seats.length} người</Text>
            </View>
            <View style={s.detail}>
              <Text style={s.small}>Ghế</Text>
              <Text style={s.body}>{state.seats.join(' · ')}</Text>
            </View>
          </View>
          <View style={s.divider} />
          <Text style={s.small}>HÀNH KHÁCH</Text>
          {state.seats.map((id) => (
            <View key={id} style={[s.passenger, { backgroundColor: '#F7F9FC', borderWidth: 0 }]}>
              <Image source={a.person} style={{ width: 22, height: 22 }} />
              <View style={s.flex}>
                <Text style={s.body}>{state.passengers[id]?.fullName}</Text>
                <Text style={s.small}>
                  {state.cancelledSeats?.includes(id)
                    ? state.refundedSeats?.includes(id)
                      ? 'Đã hủy · Đã hoàn tiền'
                      : 'Đã hủy · Chờ hoàn tiền'
                    : state.passengers[id]?.phone}
                </Text>
              </View>
              <View style={s.chip}>
                <Text style={s.chipText}>{id}</Text>
              </View>
            </View>
          ))}
          <View style={s.divider} />
          <View style={s.boarding}>
            <View style={{ alignItems: 'center' }}>
              <Text style={[s.small, { fontSize: 8 }]}>QUÉT KHI LÊN XE · VÉ MOCK</Text>
              {activeSeats.length > 0 ? (
                <LocalQr
                  payload={JSON.stringify({
                    version: 1,
                    ticketCode: code,
                    signature: `mock:${code}`,
                  })}
                  size={121}
                />
              ) : (
                <Text style={s.error}>QR vé đã hủy hết hiệu lực</Text>
              )}
              <Text style={[s.small, { fontSize: 8 }]}>{code}</Text>
            </View>
            <View style={s.locations}>
              <View style={s.row}>
                <Image source={a.pickup} style={{ width: 20, height: 20 }} />
                <View style={s.flex}>
                  <Text style={s.small}>Điểm đón</Text>
                  <Text style={s.body}>{state.pickup}</Text>
                </View>
              </View>
              <View style={s.divider} />
              <View style={s.row}>
                <Image source={a.dropoff} style={{ width: 20, height: 20 }} />
                <View style={s.flex}>
                  <Text style={s.small}>Điểm trả</Text>
                  <Text style={s.body}>{state.dropoff}</Text>
                </View>
              </View>
            </View>
          </View>
          <View style={s.success}>
            <Image source={a.paymentIcon} style={{ width: 18, height: 18 }} />
            <Text style={[s.successText, s.flex]}>Thanh toán · SePay</Text>
            <Text style={s.successText}>Thành công</Text>
            <Image source={a.paymentSuccess} style={{ width: 22, height: 22 }} />
          </View>
        </View>
        <PrimaryButton
          testID="ticket.download"
          label={saving ? 'Đang lưu…' : 'Tải ảnh vé kèm QR'}
          disabled={saving || !activeSeats.length}
          onPress={() => {
            void download('ticket');
          }}
        />
        <PrimaryButton
          testID="ticket.cancel"
          label="Hủy vé"
          disabled={!activeSeats.length || !cancellationEligible}
          onPress={() => {
            if (state.refundRequest?.stage === 'refunded')
              setState({ ...state, refundRequest: undefined });
            setCancelling(true);
          }}
        />
        <Modal
          visible={cancelling}
          animationType="slide"
          onRequestClose={() => setCancelling(false)}
        >
          <CancellationFlow
            booking={state}
            onClose={() => {
              setCancelling(false);
              onReturnToList?.();
            }}
            onUpdate={(updated) => {
              setState(updated);
              if (session?.role === 'customer') updateDemoBooking(session.accountId, updated);
            }}
          />
        </Modal>
        <View pointerEvents="none" style={{ position: 'absolute', left: -2000, top: 0 }}>
          <DownloadableTicket ref={ticketRef} state={activeState} />
          <View
            ref={qrRef}
            collapsable={false}
            style={{
              width: 600,
              height: 650,
              padding: 30,
              backgroundColor: 'white',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <LocalQr
              payload={JSON.stringify({ version: 1, ticketCode: code, signature: `mock:${code}` })}
              size={540}
            />
            <Text style={s.body}>{code}</Text>
          </View>
        </View>
      </ScrollView>
    </>
  );
}
