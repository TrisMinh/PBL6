import React from 'react';
import { Alert, Pressable, Text, View, TextInput } from 'react-native';
import { GuestScreenLayout } from './GuestScreenLayout';
import { guestStyles as styles } from './guest.styles';
import { useGuestLookupForm } from './useGuestLookupForm';
import { colors } from '../../shared/theme/tokens';
export function GuestTicketLookupScreen({
  scannedCode,
  onScanQr,
  onBack,
}: {
  scannedCode?: string;
  onScanQr?: () => void;
  onBack?: () => void;
}): React.ReactElement {
  const form = useGuestLookupForm(scannedCode);
  const signed = form.ticketCode.startsWith('BT1.');
  return (
    <GuestScreenLayout
      title="Tra cứu vé của bạn."
      subtitle="Xác nhận số điện thoại hoặc email đã dùng khi đặt vé."
      testID="screen.NEW-GUEST-LOOKUP"
      onBack={onBack}
    >
      <View style={styles.field}>
        <Text style={styles.label}>Mã vé</Text>
        <TextInput
          style={styles.input}
          testID="guest.lookup.ticketCode"
          accessibilityLabel="Mã vé"
          placeholder="Nhập mã vé"
          placeholderTextColor={colors.textSecondary}
          value={signed ? 'Đã quét QR vé BLUE' : form.ticketCode}
          editable={!signed}
          onChangeText={form.setTicketCode}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="next"
        />
        {signed && <Pressable onPress={() => form.setTicketCode('')} accessibilityRole="button">
          <Text>Nhập mã khác</Text>
        </Pressable>}
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Số điện thoại hoặc email đặt vé</Text>
        <TextInput
          style={styles.input}
          testID="guest.lookup.bookingPhone"
          accessibilityLabel="Số điện thoại đặt vé"
          placeholder="Nhập số điện thoại hoặc email"
          placeholderTextColor={colors.textSecondary}
          value={form.bookingPhone}
          onChangeText={form.setBookingPhone}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>
      {form.message && (
        <Text
          style={[styles.message, form.hasError && styles.error]}
          accessibilityRole={form.hasError ? 'alert' : undefined}
          accessibilityLiveRegion="polite"
          testID="guest.lookup.message"
        >
          {form.message}
        </Text>
      )}
      <Pressable
        style={[styles.choice, styles.primary, styles.lookupButton]}
        testID="guest.lookup.submit"
        accessibilityRole="button"
        disabled={form.isLoading}
        onPress={() => void form.submit()}
      >
        <Text style={styles.primaryText}>{form.isLoading ? 'Đang tra cứu…' : 'Tra cứu vé'}</Text>
      </Pressable>
      <Pressable
        style={[styles.choice, styles.secondary, styles.qrButton]}
        testID="guest.lookup.qr"
        accessibilityRole="button"
        onPress={
          onScanQr ?? (() => Alert.alert('Quét QR', 'Chức năng quét QR sẽ sớm được cập nhật.'))
        }
      >
        <Text style={styles.secondaryText}>Hoặc quét QR</Text>
      </Pressable>
      <Text style={styles.hint}>Bạn có thể tìm mã vé trong vé điện tử đã nhận.</Text>
      {form.result ? (
        <View style={styles.field} testID="guest.lookup.result">
          <Text style={styles.resultRow}>Mã vé: {form.result.code}</Text>
          <Text style={styles.resultRow}>Hành khách: {form.result.passengerName ?? '—'}</Text>
          <Text style={styles.resultRow}>Ghế: {form.result.seatId}</Text>
          <Text style={styles.resultRow}>Trạng thái: {
            ({ issued: 'Đã phát hành', checkedIn: 'Đã lên xe', cancelled: 'Đã hủy', refunded: 'Đã hoàn tiền', used: 'Đã sử dụng' } as Record<string, string>)[form.result.status ?? ''] ?? 'Chưa cập nhật'
          }</Text>
        </View>
      ) : null}
    </GuestScreenLayout>
  );
}
