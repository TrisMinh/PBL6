import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppDependencies } from '../../app/providers/AppProviders';
import type { CancellationQuote, Passenger, Refund, Ticket, Trip } from '../../domain/types';
import { useSession } from '../auth/useSession';
import { bookingAssets as a } from '../booking/bookingAssets';
import { BookingBackground, BookingHeader, PrimaryButton } from '../booking/BookingShared';
import { bookingStyles as s } from '../booking/booking.styles';
import { formatFare } from '../search/searchModel';
import { SearchIcon, searchAssets } from '../search/searchAssets';
import { cancellationAssets as c } from './cancellationAssets';

type Stage = 'select' | 'preview' | 'processing' | 'success' | 'failed';

function durationLabel(departureAt: string, arrivalAt: string): string {
  const duration = Math.max(0, Date.parse(arrivalAt) - Date.parse(departureAt));
  const hours = Math.floor(duration / 3_600_000);
  const minutes = Math.floor((duration % 3_600_000) / 60_000);
  return `${hours} giờ${minutes ? ` ${minutes} phút` : ''}`;
}

function cancellationPolicy(quote?: CancellationQuote | null): string {
  if (!quote) {
    return 'Phí hủy 10%, 20% hoặc 30% tùy thời điểm; không tự hủy trong 2 giờ cuối';
  }
  const gross = quote.feeVnd + quote.refundVnd;
  const rate = gross > 0 ? Math.round((quote.feeVnd / gross) * 100) : 0;
  if (rate === 10) return 'Mức 1 — Từ 24 giờ trở lên · phí 10%, hoàn 90%';
  if (rate === 20) return 'Mức 2 — Từ 6 đến dưới 24 giờ · phí 20%, hoàn 80%';
  if (rate === 30) return 'Mức 3 — Từ 2 đến dưới 6 giờ · phí 30%, hoàn 70%';
  return `Theo báo giá backend${quote.policyVersion ? ` (${quote.policyVersion})` : ''}`;
}

function cancellationFeeLabel(quote: CancellationQuote | null): string {
  if (!quote) return 'Phí hủy';
  const gross = quote.feeVnd + quote.refundVnd;
  const rate = gross > 0 ? Math.round((quote.feeVnd / gross) * 100) : 0;
  return rate > 0 ? `Phí hủy ${rate}%` : 'Phí hủy theo báo giá';
}

export function ApiCancellationFlow({
  tickets,
  trip,
  passengers,
  onClose,
  onRefundUpdate,
}: {
  tickets: Ticket[];
  trip?: Trip;
  passengers: Passenger[];
  onClose: () => void;
  onRefundUpdate: (refundAmountVnd?: number) => void;
}): React.ReactElement {
  const { session } = useSession();
  const { repository } = useAppDependencies();
  const [stage, setStage] = useState<Stage>('select');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [quote, setQuote] = useState<CancellationQuote | null>(null);
  const [refund, setRefund] = useState<Refund | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef<number>(0);
  const quoteRequest = useRef(0);
  const spin = useRef(new Animated.Value(0)).current;
  const bookingIdRef = useRef(tickets[0]?.bookingId);
  const refundAmountRef = useRef(quote?.refundVnd);
  const onRefundUpdateRef = useRef(onRefundUpdate);
  refundAmountRef.current = quote?.refundVnd;
  onRefundUpdateRef.current = onRefundUpdate;
  const selectedTickets = useMemo(
    () => tickets.filter((ticket) => selectedIds.includes(ticket.id)),
    [tickets, selectedIds],
  );
  const activeTickets = selectedTickets.length ? selectedTickets : tickets;
  const pickupNames = [...new Set(activeTickets.map((ticket) =>
    trip?.pickupStops.find((stop) => stop.id === ticket.journey?.pickupStopId)?.name,
  ).filter(Boolean))].join(', ');
  const dropoffNames = [...new Set(activeTickets.map((ticket) =>
    trip?.dropoffStops.find((stop) => stop.id === ticket.journey?.dropoffStopId)?.name,
  ).filter(Boolean))].join(', ');
  const refundableTickets = tickets.filter((ticket) => ticket.status === 'issued');
  const totalFare = selectedTickets.reduce(
    (total, ticket) => total + (ticket.fareVnd ?? trip?.fareVnd ?? 0),
    0,
  );

  useEffect(() => {
    if (stage !== 'processing') return;
    const animation = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1100,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [stage, spin]);

  useEffect(() => {
    if (stage !== 'processing' || !session || !bookingIdRef.current) return;
    let active = true;
    const bookingId = bookingIdRef.current;
    const poll = async (): Promise<void> => {
      const result = await repository.listRefunds(bookingId, session);
      if (!active || !result.ok) return;
      const candidates = result.value
        .filter(
          (item) =>
            item.bookingId === bookingId &&
            item.amountVnd === refundAmountRef.current &&
            Boolean(item.createdAt && Date.parse(item.createdAt) >= startedAt.current - 10_000),
        )
        .sort(
          (left, right) => Date.parse(right.createdAt ?? '') - Date.parse(left.createdAt ?? ''),
        );
      const latest = candidates[0];
      if (!latest) return;
      setRefund(latest);
      if (latest.state === 'succeeded') {
        setStage('success');
        onRefundUpdateRef.current(refundAmountRef.current);
      } else if (latest.state === 'failed') {
        setStage('failed');
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), 2500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [stage, session, repository]);

  const toggleTicket = (ticket: Ticket): void => {
    if (ticket.status !== 'issued') return;
    setSelectedIds((current) =>
      current.includes(ticket.id)
        ? current.filter((id) => id !== ticket.id)
        : [...current, ticket.id],
    );
    setQuote(null);
    setError(null);
  };

  useEffect(() => {
    if (stage !== 'select' || !session) return;
    if (selectedIds.length === 0) {
      setBusy(false);
      return;
    }
    let active = true;
    const requestId = ++quoteRequest.current;
    setBusy(true);
    setError(null);
    void repository
      .quoteCancellation({ ticketIds: selectedIds, session })
      .then((result) => {
        if (!active || requestId !== quoteRequest.current) return;
        if (result.ok) setQuote(result.value);
        else {
          setQuote(null);
          setError(result.message);
        }
      })
      .catch((reason: unknown) => {
        if (!active || requestId !== quoteRequest.current) return;
        setQuote(null);
        setError(reason instanceof Error ? reason.message : 'Không tính được phí hủy vé.');
      })
      .finally(() => {
        if (active && requestId === quoteRequest.current) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [stage, session, repository, selectedIds]);

  const loadQuote = async (): Promise<void> => {
    if (!session || selectedIds.length === 0) return;
    if (
      quote &&
      quote.ticketIds.length === selectedIds.length &&
      selectedIds.every((id) => quote.ticketIds.includes(id))
    ) {
      setStage('preview');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await repository.quoteCancellation({ ticketIds: selectedIds, session });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setQuote(result.value);
    setStage('preview');
  };

  const confirmCancellation = async (): Promise<void> => {
    if (!session || !quote) return;
    setBusy(true);
    setError(null);
    const result = await repository.cancelTickets({
      quoteId: quote.id,
      version: quote.version,
      session,
      idempotencyKey: `mobile-cancel-${quote.id}`,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    startedAt.current = Date.now();
    setRefund(result.value);
    setStage('processing');
    // The backend cancellation endpoint invalidates tickets and releases seats
    // as soon as it accepts the request. Refresh those records now; the refund
    // status remains pending until the backend reports a successful transfer.
    onRefundUpdateRef.current(quote.refundVnd);
  };

  const title =
    stage === 'select' ? 'Chọn vé cần hủy' : stage === 'preview' ? 'Xác nhận hủy vé' : 'Hoàn tiền';
  const rotation = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={s.root}>
      <BookingBackground />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={s.content}>
          {stage !== 'success' ? (
            <BookingHeader
              title={title}
              blue
              onBack={() =>
                stage === 'preview'
                  ? setStage('select')
                  : stage === 'select'
                    ? onClose()
                    : undefined
              }
              status={stage === 'processing' || stage === 'failed' ? a.shield : undefined}
            />
          ) : (
            <View style={{ height: 56 }} />
          )}
          <ScrollView
            testID={`cancellation.api.${stage}`}
            contentContainerStyle={[s.scroll, { paddingTop: 0 }]}
          >
            {stage === 'select' || stage === 'preview' ? (
              <View style={s.ticket}>
                <View style={s.spread}>
                  <Image source={a.logo} style={s.logo} resizeMode="contain" />
                  <Text style={s.small}>{tickets[0]?.journey?.bookingCode ?? tickets[0]?.code}</Text>
                </View>
                <View style={s.row}>
                  <View style={s.route}>
                    <Text style={s.routeTitle}>{trip?.origin ?? 'Điểm đi'}</Text>
                    <Text style={s.small}>{pickupNames}</Text>
                  </View>
                  <View style={s.routeCenter}>
                    <SearchIcon source={searchAssets.line} width={94} height={2} />
                    <View style={{ position: 'absolute' }}>
                      <SearchIcon source={searchAssets.bus} width={26} height={17} />
                    </View>
                    <Text style={s.small}>
                      {trip ? durationLabel(trip.departureAt, trip.arrivalAt) : ''}
                    </Text>
                  </View>
                  <View style={s.route}>
                    <Text style={[s.routeTitle, s.right]}>{trip?.destination ?? 'Điểm đến'}</Text>
                    <Text style={[s.small, s.right]}>{dropoffNames}</Text>
                  </View>
                </View>
                <View style={s.detailGrid}>
                  <View style={s.detail}>
                    <Text style={s.small}>Trạng thái vé</Text>
                    <Text style={s.body}>
                      {stage === 'preview'
                        ? `Sẽ hủy ${selectedTickets.map((item) => item.seatId).join(', ')}`
                        : `Đã chọn ${selectedTickets.length} / ${refundableTickets.length} vé`}
                    </Text>
                  </View>
                  <View style={s.detail}>
                    <Text style={s.small}>Khởi hành</Text>
                    <Text style={s.body}>
                      {trip
                        ? new Date(trip.departureAt).toLocaleString('vi-VN')
                        : 'Theo lịch chuyến'}
                    </Text>
                  </View>
                  <View style={s.detail}>
                    <Text style={s.small}>Hành khách</Text>
                    <Text style={s.body}>{selectedTickets.length} người</Text>
                  </View>
                  <View style={s.detail}>
                    <Text style={s.small}>
                      {stage === 'preview' ? 'Sau khi xác nhận' : 'Chọn một hoặc nhiều'}
                    </Text>
                    <Text style={s.body}>
                      {stage === 'preview' ? 'QR vé đã hủy hết hiệu lực' : 'Chạm để chọn vé'}
                    </Text>
                  </View>
                </View>
                <View style={s.divider} />
                {tickets.map((ticket) => {
                  const checked = selectedIds.includes(ticket.id);
                  const disabled = ticket.status !== 'issued';
                  return (
                    <Pressable
                      key={ticket.id}
                      testID={`cancel.api.ticket.${ticket.id}`}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked, disabled: disabled || stage === 'preview' }}
                      disabled={disabled || stage === 'preview'}
                      onPress={() => toggleTicket(ticket)}
                      style={[
                        s.passenger,
                        (disabled || (stage === 'preview' && !checked)) && { opacity: 0.5 },
                      ]}
                    >
                      {stage === 'preview' ? (
                        <View style={s.avatar}>
                          <Image source={a.person} style={{ width: 18, height: 18 }} />
                        </View>
                      ) : null}
                      <View style={s.flex}>
                        <Text style={s.body}>{ticket.passengerName ?? 'Hành khách'}</Text>
                        <Text style={s.small}>
                          {passengers.find((passenger) => passenger.seatId === ticket.seatId)
                            ?.phone ||
                            ticket.bookingPhone ||
                            'Không có số điện thoại'}
                        </Text>
                      </View>
                      <View>
                        <Text style={[s.small, s.right]}>Ghế</Text>
                        <Text style={s.body}>{ticket.seatId}</Text>
                      </View>
                      {stage === 'preview' ? null : (
                        <Image
                          source={checked ? c.checked : c.unchecked}
                          style={{ width: 22, height: 22 }}
                        />
                      )}
                    </Pressable>
                  );
                })}
                <View style={s.divider} />
                <View style={s.field}>
                  <Image source={a.pickup} style={{ width: 20, height: 20 }} />
                  <View style={s.flex}>
                    <Text style={s.small}>Điểm đón</Text>
                    <Text style={s.body}>
                      {pickupNames || 'Theo xác nhận đặt vé'}
                    </Text>
                  </View>
                </View>
                <View style={s.field}>
                  <Image source={c.policy} style={{ width: 20, height: 20 }} />
                  <View style={s.flex}>
                    <Text style={s.small}>Chính sách hủy</Text>
                    <Text style={s.body}>{cancellationPolicy(quote)}</Text>
                  </View>
                </View>
                <View style={s.field}>
                  <Image source={a.receipt} style={{ width: 20, height: 20 }} />
                  <View style={s.flex}>
                    <Text style={s.small}>Chi phí</Text>
                    <Text style={s.body}>Giá vé: {formatFare(totalFare)}</Text>
                    <Text style={s.small}>
                      {busy && !quote
                        ? 'Đang tính phí hủy…'
                        : `${cancellationFeeLabel(quote)}: ${formatFare(quote?.feeVnd ?? 0)}`}
                    </Text>
                  </View>
                  <Text style={[s.body, s.bold]}>
                    {busy && selectedIds.length > 0 && !quote
                      ? 'Đang tính…'
                      : formatFare(quote?.refundVnd ?? 0)}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={s.paymentCard}>
                {stage === 'success' ? (
                  <View
                    style={{
                      width: 92,
                      height: 92,
                      borderRadius: 46,
                      backgroundColor: '#E6F7EC',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ color: '#1A9B52', fontSize: 54, fontWeight: '700' }}>✓</Text>
                  </View>
                ) : (
                  <View
                    style={{
                      width: 92,
                      height: 92,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Animated.View
                      style={{
                        position: 'absolute',
                        width: 78,
                        height: 78,
                        borderRadius: 39,
                        borderWidth: 4,
                        borderColor: '#DCE9FF',
                        borderTopColor: '#246BEB',
                        borderRightColor: '#246BEB',
                        transform: [{ rotate: rotation }],
                      }}
                    />
                    <Image source={a.bus} style={{ width: 32, height: 32 }} resizeMode="contain" />
                  </View>
                )}
                <View style={stage === 'success' ? s.issued : s.pill}>
                  <Text style={stage === 'success' ? s.issuedText : s.pillText}>
                    {stage === 'success'
                      ? 'Hoàn tiền thành công'
                      : stage === 'failed'
                        ? 'Hoàn tiền chưa thành công'
                        : refund?.id
                          ? 'Đang xử lý'
                          : 'Vé đã hủy · Đang tạo yêu cầu hoàn tiền'}
                  </Text>
                </View>
                <Text style={stage === 'success' ? s.paymentSuccessTitle : s.paymentTitle}>
                  {stage === 'success'
                    ? 'Đã hoàn tiền'
                    : stage === 'failed'
                      ? 'Không thể hoàn tiền'
                      : 'Đang xử lý yêu cầu'}
                </Text>
                <Text style={s.paymentSuccessNote}>
                  {stage === 'success'
                    ? 'Backend đã xác nhận giao dịch hoàn tiền thành công.'
                    : stage === 'failed'
                      ? 'Backend báo giao dịch hoàn tiền thất bại. Bạn có thể quay lại và kiểm tra vé.'
                      : refund?.id
                        ? 'Vé đã hủy và ghế đã được trả trống. Yêu cầu hoàn tiền đang được xử lý.'
                        : 'Backend đã nhận yêu cầu hủy vé; đang chờ tạo bản ghi hoàn tiền.'}
                </Text>
                <View style={s.progress}>
                  <View style={[s.progressTrack, { left: '16.67%', right: '16.67%' }]} />
                  <View
                    style={{
                      position: 'absolute',
                      left: '16.67%',
                      right: stage === 'success' ? '16.67%' : '50%',
                      top: 23,
                      height: 3,
                      backgroundColor: stage === 'success' ? '#24A15A' : '#246BEB',
                      borderRadius: 2,
                    }}
                  />
                  <View style={s.progressLabels}>
                    {['Vé đã hủy', 'Đang xử lý', 'Hoàn tiền thành công'].map((label, index) => (
                        <View key={label} style={[s.progressStep, { flex: 1 }]}>
                        <Image
                          source={
                            stage === 'success' || index === 0
                              ? c.received
                              : index === 1
                                ? c.verifying
                                : c.complete
                          }
                          style={{ width: 20, height: 20 }}
                        />
                        <Text style={s.small}>{label}</Text>
                      </View>
                    ))}
                  </View>
                </View>
                <View style={s.paymentSummary}>
                  <View style={s.spread}>
                    <View style={s.flex}>
                      <Text style={s.body}>
                        {trip ? `${trip.origin} → ${trip.destination}` : 'Hoàn tiền vé'}
                      </Text>
                      <Text style={s.small}>
                        {trip ? new Date(trip.departureAt).toLocaleString('vi-VN') : ''}
                      </Text>
                    </View>
                    <Text style={[s.body, s.bold]}>
                      {formatFare(refund?.amountVnd ?? quote?.refundVnd ?? 0)}
                    </Text>
                  </View>
                </View>
                <View style={s.paymentSummary}>
                  <Text style={s.small}>Mã hoàn tiền</Text>
                  <Text testID="cancel.api.refund.reference" style={s.body}>
                    {refund?.id || 'Đang chờ backend tạo mã hoàn tiền'}
                  </Text>
                  <Text testID="cancel.api.refund.status" style={s.small}>
                    {refund?.state === 'succeeded'
                      ? 'Giao dịch hoàn tiền thành công'
                      : refund?.state === 'failed'
                        ? 'Giao dịch hoàn tiền thất bại'
                        : refund?.id
                          ? 'Đang xử lý yêu cầu hoàn tiền'
                          : 'Đang gửi yêu cầu hoàn tiền'}
                  </Text>
                </View>
                {stage === 'success' ? (
                  <View style={s.success}>
                    <Image source={a.confirmed} style={{ width: 18, height: 18 }} />
                    <Text style={s.successText}>Vé đã hủy và yêu cầu hoàn tiền hoàn tất</Text>
                  </View>
                ) : null}
              </View>
            )}
            {stage === 'select' ? (
              <PrimaryButton
                testID="cancel.api.preview"
                label={busy ? 'ĐANG XEM PHÍ…' : 'XEM PHÍ VÀ TIỀN HOÀN'}
                disabled={!selectedIds.length || busy}
                onPress={() => void loadQuote()}
              />
            ) : null}
            {stage === 'preview' ? (
              <PrimaryButton
                testID="cancel.api.confirm"
                label={busy ? 'ĐANG GỬI YÊU CẦU…' : `XÁC NHẬN HỦY ${selectedTickets.length} VÉ`}
                disabled={busy}
                onPress={() => void confirmCancellation()}
              />
            ) : null}
            {stage === 'select' || stage === 'preview' ? (
              <View style={s.spread}>
                <Text style={s.small}>
                  Được hoàn{' '}
                  <Text style={s.body}>
                    {busy && selectedIds.length > 0 && !quote
                      ? 'Đang tính…'
                      : formatFare(quote?.refundVnd ?? 0)}
                  </Text>
                </Text>
                <Text style={s.small}>Theo điều kiện backend</Text>
              </View>
            ) : null}
            {error ? (
              <Text accessibilityRole="alert" style={[s.small, { color: '#C62828' }]}>
                {error}
              </Text>
            ) : null}
            {stage === 'success' || stage === 'failed' ? (
              <PrimaryButton testID="cancel.api.done" label="QUAY LẠI" onPress={onClose} />
            ) : null}
          </ScrollView>
        </View>
      </SafeAreaView>
    </View>
  );
}
