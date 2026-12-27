import React from 'react';
import { Alert, Keyboard, Pressable, Text, View, TextInput } from 'react-native';
import { GuestTicketSheet } from './GuestTicketSheet';
import { scannedPublicCode } from './useGuestQrScanner';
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
  const publicCode = scannedPublicCode(form.ticketCode);
  const contact = React.useRef<TextInput>(null);
  const submit = (): void => {
    Keyboard.dismiss();
    void form.submit();
  };
  return (
    <GuestScreenLayout
      title="Tra cứu vé của bạn."
      subtitle="Xác nhận số điện thoại hoặc email đã dùng khi đặt vé."
      testID="screen.NEW-GUEST-LOOKUP"
      onBack={onBack}
    >
      <View style={[styles.field, styles.codeRow]}>
        <Text style={styles.label}>Mã vé</Text>
        <TextInput
          style={[styles.input, styles.codeInput]}
          testID="guest.lookup.ticketCode"
          accessibilityLabel="Mã vé"
          placeholder="Nhập mã vé"
          placeholderTextColor={colors.textSecondary}
          value={publicCode ?? form.ticketCode}
          editable={!publicCode && !form.isLoading}
          onChangeText={form.setTicketCode}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="next"
          onSubmitEditing={() => contact.current?.focus()}
        />
        {publicCode && (
          <Pressable
            style={styles.changeCode}
            disabled={form.isLoading}
            onPress={() => form.setTicketCode('')}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryText}>Đổi mã</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Số điện thoại hoặc email đặt vé</Text>
        <TextInput
          style={styles.input}
          testID="guest.lookup.bookingPhone"
          ref={contact}
          editable={!form.isLoading}
          accessibilityLabel="Số điện thoại hoặc email đặt vé"
          returnKeyType="search"
          onSubmitEditing={submit}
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
        onPress={submit}
      >
        <Text style={styles.primaryText}>{form.isLoading ? 'Đang tra cứu…' : 'Tra cứu vé'}</Text>
      </Pressable>
      <Pressable
        style={[styles.choice, styles.secondary, styles.qrButton]}
        testID="guest.lookup.qr"
        disabled={form.isLoading}
        accessibilityRole="button"
        onPress={
          onScanQr ?? (() => Alert.alert('Quét QR', 'Chức năng quét QR sẽ sớm được cập nhật.'))
        }
      >
        <Text style={styles.secondaryText}>Hoặc quét QR</Text>
      </Pressable>
      <Text style={styles.hint}>Bạn có thể tìm mã vé trong vé điện tử đã nhận.</Text>
      {form.result ? <GuestTicketSheet ticket={form.result} onClose={form.dismissResult} /> : null}
    </GuestScreenLayout>
  );
}
