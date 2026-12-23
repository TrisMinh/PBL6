import { bookingTrip } from './bookingModel';
import React, { useEffect, useRef, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { PaymentAttempt } from '../../domain/types';
import { bookingStyles as s } from './booking.styles';
import { bookingAssets as a } from './bookingAssets';
import { remainingHold, type BookingState } from './bookingModel';
import { formatFare } from '../search/searchModel';
import { PrimaryButton } from './BookingShared';
import { LocalQr } from './LocalQr';

const sePayFormFields = [
  'order_amount', 'merchant', 'currency', 'operation', 'order_description',
  'order_invoice_number', 'customer_id', 'payment_method', 'success_url',
  'error_url', 'cancel_url', 'lang', 'signature',
];

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character);
}
export function PaymentScreen({
  state,
  now,
  onReported,
  onConfirmed,
  onBackToQr,
  apiMode = false,
  apiBusy = false,
  apiError,
  apiPayment,
  onRefreshApiPayment,
  onReconcileApiPayment,
  onRetryApiPayment,
  onCancelApiPayment,
  onCheckoutReturned,
  onBackToTickets,
  onViewTicket,
}: {
  state: BookingState;
  now: number;
  onReported: () => void;
  onConfirmed: () => void;
  onBackToQr: () => void;
  apiMode?: boolean;
  apiBusy?: boolean;
  apiError?: string | null;
  apiPayment?: PaymentAttempt;
  onRefreshApiPayment?: () => Promise<void>;
  onReconcileApiPayment?: () => Promise<void>;
  onRetryApiPayment?: () => void;
  onCancelApiPayment?: () => Promise<void>;
  onCheckoutReturned?: () => void;
  onBackToTickets?: () => void;
  onViewTicket?: () => Promise<void>;
}): React.ReactElement {
  const [checkoutReturnedPaymentId, setCheckoutReturnedPaymentId] = useState<string | null>(null);
  const [checkoutLoadError, setCheckoutLoadError] = useState<string | null>(null);
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [checkoutReloadKey, setCheckoutReloadKey] = useState(0);
  const checkoutReturned = !!apiPayment?.id && checkoutReturnedPaymentId === apiPayment.id;
  const refreshPaymentRef = useRef(onRefreshApiPayment);
  useEffect(() => { refreshPaymentRef.current = onRefreshApiPayment; }, [onRefreshApiPayment]);
  useEffect(() => {
    setCheckoutLoadError(null);
    setCheckoutReturnedPaymentId(null);
    setCheckoutVisible(apiPayment?.state === 'pending');
  }, [apiPayment?.id]);
  useEffect(() => {
    if (!checkoutReturned || apiPayment?.state !== 'pending' || !onRefreshApiPayment) return undefined;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      void refreshPaymentRef.current?.();
      if (attempts >= 24) clearInterval(timer);
    }, 4000);
    return () => clearInterval(timer);
  }, [checkoutReturned, apiPayment?.state, !!onRefreshApiPayment]);

  if (apiMode) {
    const action = apiPayment?.providerAction;
    const actionUrl = action?.actionUrl;
    const allowedCheckout = actionUrl ? (() => {
      try {
        const url = new URL(actionUrl);
        return url.protocol === 'https:' && ['pay.sepay.vn', 'pay-sandbox.sepay.vn'].includes(url.hostname);
      } catch { return false; }
    })() : false;
    const checkoutFields = action
      ? sePayFormFields
          .filter((key) => typeof action[key] === 'string')
          .map((key) => `<input type="hidden" name="${key}" value="${escapeHtml(action[key] ?? '')}" />`)
          .join('')
      : '';
    const checkoutHtml = action && allowedCheckout
      ? `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1" /></head><body><form id="sepay-checkout" method="POST" action="${escapeHtml(actionUrl!)}">${checkoutFields}</form><script>document.getElementById('sepay-checkout').submit();</script></body></html>`
      : '<!doctype html><html><body></body></html>';
    const callbackUrls = action
      ? [action.success_url, action.error_url, action.cancel_url].filter((value): value is string => !!value)
      : [];
    const isReturnUrl = (url: string): boolean => callbackUrls.some((callback) => {
      try {
        const actual = new URL(url);
        const expected = new URL(callback);
        return actual.origin === expected.origin && actual.pathname === expected.pathname;
      } catch { return url.startsWith(callback); }
    });
    const onCheckoutNavigation = (requestUrl: string): boolean => {
      if (isReturnUrl(requestUrl) || requestUrl.startsWith('bluemobile://payment-result')) {
        setCheckoutLoadError(null);
        setCheckoutReturnedPaymentId(apiPayment?.id ?? null);
        setCheckoutVisible(false);
        onCheckoutReturned?.();
        return false;
      }
      if (requestUrl === 'about:blank') return true;
      try {
        const url = new URL(requestUrl);
        if (url.protocol === 'https:' && (url.hostname === 'sepay.vn' || url.hostname.endsWith('.sepay.vn'))) return true;
        setCheckoutLoadError(`SePay muốn mở một địa chỉ không được phép (${url.hostname || url.protocol}).`);
        return false;
      } catch {
        setCheckoutLoadError('Địa chỉ chuyển hướng checkout SePay không hợp lệ.');
        return false;
      }
    };
    return (
      <ScrollView contentContainerStyle={[s.scroll, { paddingTop: 10 }]}>
        <View style={s.paymentCard}>
          <Text style={s.paymentTitle}>Thanh toán qua SePay</Text>
          {apiBusy ? <Text style={s.body}>Đang kết nối cổng thanh toán…</Text> : null}
          {apiPayment?.state === 'succeeded' ? (
            <Text accessibilityRole="header" style={s.paymentSuccessTitle}>Thanh toán thành công</Text>
          ) : apiPayment ? (
            <Text style={s.body}>Trạng thái: {apiPayment.state === 'pending' ? 'Đang chờ thanh toán' : apiPayment.state === 'failed' ? 'Thanh toán thất bại' : 'Đã hủy'}</Text>
          ) : null}
          {apiPayment?.state === 'succeeded' ? (
            <Text style={s.paymentSuccessNote}>
              Đơn đặt vé đã được xác nhận. Vé của bạn nằm trong mục Vé.
            </Text>
          ) : null}
          {apiError ? <Text accessibilityRole="alert" style={s.error}>{apiError}</Text> : null}
          {checkoutLoadError ? <Text accessibilityRole="alert" style={s.error}>{checkoutLoadError}</Text> : null}
          {apiPayment?.state === 'pending' && !checkoutReturned && allowedCheckout ? (
            <>
              <Text style={s.body}>
                Hoàn tất thao tác trên trang thanh toán SePay. Đóng trang chỉ quay lại app, không hủy giao dịch.
              </Text>
              <PrimaryButton
                label="Mở lại trang thanh toán SePay"
                onPress={() => {
                  setCheckoutLoadError(null);
                  setCheckoutReloadKey((key) => key + 1);
                  setCheckoutVisible(true);
                }}
              />
            </>
          ) : null}
          {allowedCheckout ? <Modal
            visible={checkoutVisible && apiPayment?.state === 'pending' && !checkoutReturned}
            animationType="slide"
            presentationStyle="fullScreen"
            onRequestClose={() => setCheckoutVisible(false)}
          >
            <View style={{ flex: 1, backgroundColor: 'white', paddingTop: 8 }}>
              <View style={{ minHeight: 52, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#E3EAF3' }}>
                <Text style={s.body}>Thanh toán</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Đóng trang thanh toán" onPress={() => setCheckoutVisible(false)} hitSlop={12}>
                  <Text style={s.link}>Đóng</Text>
                </Pressable>
              </View>
              {checkoutLoadError ? <Text accessibilityRole="alert" style={[s.error, { padding: 12 }]}>{checkoutLoadError}</Text> : null}
              <WebView
                key={checkoutReloadKey}
                style={{ flex: 1, width: '100%' }}
                originWhitelist={['*']}
                source={{ html: checkoutHtml, baseUrl: `${new URL(actionUrl!).origin}/` }}
                onShouldStartLoadWithRequest={(request) => onCheckoutNavigation(request.url)}
                onError={(event) => setCheckoutLoadError(`Không tải được checkout SePay (mã ${event.nativeEvent.code}).`)}
                onHttpError={(event) => setCheckoutLoadError(`Checkout SePay trả về HTTP ${event.nativeEvent.statusCode}.`)}
                onLoad={() => setCheckoutLoadError(null)}
                startInLoadingState
                renderLoading={() => <View style={{ padding: 16 }}><Text style={s.body}>Đang tải trang thanh toán SePay…</Text></View>}
                renderError={() => <View style={{ padding: 16 }}><Text style={s.error}>Không tải được trang thanh toán SePay.</Text></View>}
                javaScriptEnabled
                domStorageEnabled
                thirdPartyCookiesEnabled
                sharedCookiesEnabled
                nestedScrollEnabled
                setSupportMultipleWindows={false}
              />
            </View>
          </Modal> : null}
          {apiPayment?.state === 'pending' && checkoutReturned ? (
            <Text style={s.body}>Đang chờ backend xác nhận. App sẽ tự kiểm tra trạng thái trong khoảng 96 giây.</Text>
          ) : null}
          {apiPayment?.state === 'pending' && !checkoutReturned && actionUrl && !allowedCheckout ? (
            <Text accessibilityRole="alert" style={s.error}>Backend trả về địa chỉ checkout không được phép mở.</Text>
          ) : null}
          {!apiPayment && !apiBusy ? <Text style={s.body}>Chưa tạo giao dịch thanh toán.</Text> : null}
          {apiPayment?.state === 'failed' || apiPayment?.state === 'cancelled' ? (
            <PrimaryButton label="Tạo giao dịch mới" onPress={onRetryApiPayment ?? (() => undefined)} />
          ) : null}
          {apiPayment?.state === 'pending' ? (
            <PrimaryButton label={apiBusy ? 'Đang xử lý…' : 'Hủy giao dịch'} disabled={apiBusy} onPress={() => void onCancelApiPayment?.()} />
          ) : null}
          {apiPayment && apiPayment.state !== 'succeeded' ? (
            <PrimaryButton
              label="Đối soát giao dịch SePay"
              disabled={apiBusy}
              onPress={() => void (onReconcileApiPayment ?? onRefreshApiPayment)?.()}
            />
          ) : null}
          {apiPayment?.state === 'succeeded' ? (
            <View style={s.paymentActions}>
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  testID="booking.payment.viewTicket"
                  label={apiBusy ? 'Đang tải…' : 'Xem vé'}
                  disabled={apiBusy}
                  onPress={() => void onViewTicket?.()}
                />
              </View>
              <Pressable
                testID="booking.payment.backToTickets"
                accessibilityRole="button"
                accessibilityState={{ disabled: apiBusy }}
                disabled={apiBusy}
                style={[s.paymentSecondaryButton, apiBusy && s.disabled]}
                onPress={onBackToTickets ?? (() => undefined)}
              >
                <Text style={s.paymentSecondaryButtonText}>Quay lại</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </ScrollView>
    );
  }
  const processing = state.stage === 'processing';
  const expired = !!state.expiresAt && now >= state.expiresAt;
  const reference = `${bookingTrip(state).id}-DEMO-${state.seats.join('-')}`;
  const total = state.seats.length * bookingTrip(state).fare;
  return (
    <ScrollView
      contentContainerStyle={[s.scroll, { paddingTop: 10 }]}
      testID={processing ? 'screen.FIGMA-31-172' : 'screen.NEW-SEPAY-CHECKOUT'}
    >
      <View style={s.paymentCard}>
        {processing ? (
          <>
            <Image source={a.processing} style={{ width: 88, height: 88, marginTop: 6 }} />
            <View style={s.pill}>
              <Text style={s.pillText}>Đang xử lý</Text>
            </View>
            <Text style={s.paymentTitle}>Đang kiểm tra thanh toán</Text>
            <Text style={[s.small, { textAlign: 'center' }]}>
              Thường hoàn tất trong dưới 1 phút
            </Text>
            <View style={s.progress}>
              <View style={s.progressTrack} />
              <View style={s.progressLabels}>
                {[
                  [a.received, 'Đã nhận'],
                  [a.verifying, 'Đối soát'],
                  [a.complete, 'Hoàn tất'],
                ].map(([asset, label]) => (
                  <View key={label} style={s.progressStep}>
                    <Image source={Number(asset)} style={{ width: 20, height: 20 }} />
                    <Text style={s.small}>{label}</Text>
                  </View>
                ))}
              </View>
            </View>
          </>
        ) : (
          <>
            <Text style={s.paymentTitle}>Thanh toán qua SePay</Text>
            <Text style={s.note}>Quét mã để thanh toán đơn đặt vé</Text>
            <View style={s.qr}>
              <LocalQr
                payload={JSON.stringify({
                  type: 'SEPAY_DEMO_NOT_PAYABLE',
                  reference,
                  amount: total,
                })}
                size={210}
              />
            </View>
            <View style={s.pill}>
              <Text style={s.pillText}>MÃ MÔ PHỎNG · KHÔNG CHUYỂN TIỀN THẬT</Text>
            </View>
            <Text style={s.timer}>{remainingHold(state.expiresAt, now)}</Text>
          </>
        )}
        <View style={s.paymentSummary}>
          <View style={s.row}>
            <Image source={a.bus} style={{ width: 34, height: 34 }} />
            <View style={s.flex}>
              <Text style={s.body}>{bookingTrip(state).origin ?? 'TP.HCM'} → {bookingTrip(state).destination ?? 'Lâm Đồng'}</Text>
              <Text style={s.small}>
                {bookingTrip(state).operator} · {bookingTrip(state).departureDate ?? 'Theo lịch chuyến'} · {bookingTrip(state).departure}
              </Text>
            </View>
            <Text style={[s.body, s.bold]}>{formatFare(total)}</Text>
          </View>
          <Text style={s.small}>Ghế: {state.seats.join(', ')}</Text>
        </View>
        <View style={s.paymentSummary}>
          <View style={s.row}>
            <Image source={a.receipt} style={{ width: 20, height: 20 }} />
            <View style={s.flex}>
              <Text style={s.small}>Mã đặt chỗ</Text>
              <Text style={s.body}>{reference}</Text>
            </View>
          </View>
        </View>
        {processing ? (
          <View style={s.success}>
            <Image source={a.confirmed} style={{ width: 18, height: 18 }} />
            <Text style={s.successText}>Không cần thanh toán lại</Text>
          </View>
        ) : (
          <View style={{ width: '100%' }}>
            <PrimaryButton
              testID="booking.payment.reported"
              label="Tôi đã chuyển tiền"
              onPress={onReported}
              disabled={expired}
            />
          </View>
        )}
        {state.error && (
          <Text accessibilityRole="alert" style={s.error}>
            {state.error}
          </Text>
        )}
        {expired && (
          <Text accessibilityRole="alert" style={s.error}>
            Phiên giữ ghế đã hết hạn. Chưa phát hành vé.
          </Text>
        )}
      </View>
      <View style={s.mockPanel}>
        <Text style={s.body}>Mô phỏng hệ thống xác nhận</Text>
        <Text style={s.note}>
          Chỉ dành cho bản mock. Nút này giả lập kết quả đối soát từ hệ thống; nút “Tôi đã chuyển
          tiền” không xác nhận thành công.
        </Text>
        <PrimaryButton
          testID="booking.payment.confirmed"
          label="Giả lập hệ thống xác nhận thành công"
          onPress={onConfirmed}
          disabled={expired}
        />
      </View>
      {processing && (
        <Pressable accessibilityRole="button" onPress={onBackToQr}>
          <Text style={s.link}>Xem lại mã QR</Text>
        </Pressable>
      )}
      <View style={s.row}>
        <Image source={a.ticket} style={{ width: 20, height: 20 }} />
        <View style={s.flex}>
          <Text style={s.body}>Kết quả sẽ lưu trong Vé</Text>
          <Text style={s.small}>Tự động cập nhật khi hoàn tất</Text>
        </View>
      </View>
    </ScrollView>
  );
}
