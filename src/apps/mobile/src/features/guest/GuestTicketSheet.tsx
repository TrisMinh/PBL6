import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Ticket } from '../../domain/types';
import { colors, typography } from '../../shared/theme/tokens';
import { LocalQr } from '../booking/LocalQr';

const labels = {
  issued: 'Đã phát hành',
  checkedIn: 'Đã lên xe',
  cancelled: 'Đã hủy',
  refunded: 'Đã hoàn tiền',
  used: 'Đã sử dụng',
};

export function GuestTicketSheet({
  ticket,
  onClose,
}: {
  ticket: Ticket;
  onClose: () => void;
}): React.ReactElement {
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const offset = useRef(new Animated.Value(height)).current;
  useEffect(() => {
    Animated.timing(offset, { toValue: 0, duration: 300, useNativeDriver: true }).start();
  }, [offset]);
  const close = (): void => {
    Animated.timing(offset, { toValue: height, duration: 220, useNativeDriver: true }).start(
      ({ finished }) => {
        if (finished) onClose();
      },
    );
  };
  const restore = (): void =>
    Animated.spring(offset, { toValue: 0, overshootClamping: true, useNativeDriver: true }).start();
  const startY = useRef(0);
  const issued = ticket.status === 'issued';
  const cancelled = ticket.status === 'cancelled';
  return (
    <Modal transparent visible onRequestClose={close} statusBarTranslucent>
      <View style={s.container}>
        <Animated.View
          style={[
            s.backdrop,
            { opacity: offset.interpolate({ inputRange: [0, height], outputRange: [1, 0] }) },
          ]}
        >
          <Pressable style={{ flex: 1 }} accessible={false} onPress={close} />
        </Animated.View>
        <Animated.View
          testID="guest.lookup.result"
          style={[
            s.sheet,
            { maxHeight: height - insets.top - 16, transform: [{ translateY: offset }] },
          ]}
        >
          <View
            onStartShouldSetResponder={() => true}
            onResponderGrant={(e) => {
              startY.current = e.nativeEvent.pageY;
            }}
            onResponderMove={(e) =>
              offset.setValue(Math.max(0, e.nativeEvent.pageY - startY.current))
            }
            onResponderRelease={(e) =>
              e.nativeEvent.pageY - startY.current > 65 ? close() : restore()
            }
            onResponderTerminate={restore}
          >
            <View style={s.handle} />
            <View style={s.header}>
              <Text style={s.title}>Thông tin vé</Text>
              <Pressable
                hitSlop={6}
                style={s.close}
                accessibilityRole="button"
                accessibilityLabel="Đóng thông tin vé"
                onPress={close}
              >
                <Text style={s.cross}>×</Text>
              </Pressable>
            </View>
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: Math.max(24, insets.bottom + 12) }}>
            <View style={s.pass}>
              <View style={s.details}>
                <View style={s.row}>
                  <Text style={s.label}>Mã vé</Text>
                  <Text style={[s.badge, issued && s.active, cancelled && s.cancelled]}>
                    {labels[ticket.status]}
                  </Text>
                </View>
                <Text selectable style={s.code}>
                  {ticket.code}
                </Text>
                <View style={s.row}>
                  <View style={s.person}>
                    <Text style={s.label}>Hành khách</Text>
                    <Text style={s.value}>{ticket.passengerName || '—'}</Text>
                  </View>
                  <View style={s.seat}>
                    <Text style={s.label}>Ghế</Text>
                    <Text style={s.seatCode}>{ticket.seatId}</Text>
                  </View>
                </View>
                {ticket.fareVnd != null && (
                  <View style={s.row}>
                    <Text style={s.label}>Giá vé</Text>
                    <Text style={s.value}>{ticket.fareVnd.toLocaleString('vi-VN')} đ</Text>
                  </View>
                )}
              </View>
              {issued && !!ticket.qrPayload && (
                <View style={s.qr} testID="guest.lookup.qrResult">
                  <LocalQr payload={ticket.qrPayload} size={Math.min(width - 90, 210)} />
                  <Text style={s.hint}>Đưa mã QR cho tài xế khi lên xe</Text>
                </View>
              )}
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const fonts = typography.fontFamily;
const s = StyleSheet.create({
  container: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  backdrop: { position: 'absolute', inset: 0, backgroundColor: 'rgba(6, 21, 46, 0.46)' },
  sheet: {
    width: '100%',
    maxWidth: 540,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderDivider,
    alignSelf: 'center',
    marginVertical: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  title: { fontFamily: fonts.bold, fontSize: 21, color: colors.textPrimary },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.guestButtonBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cross: { fontSize: 25, lineHeight: 28, color: colors.textMuted },
  pass: { borderWidth: 1, borderRadius: 20, borderColor: colors.borderDivider, overflow: 'hidden' },
  details: { backgroundColor: colors.guestButtonBg, padding: 18, gap: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  label: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  badge: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
    color: colors.textMuted,
    backgroundColor: colors.surface,
  },
  active: { backgroundColor: '#DDF6EA', color: '#076642' },
  cancelled: { backgroundColor: '#FEECE9', color: colors.danger },
  code: {
    color: colors.textPrimary,
    fontFamily: fonts.bold,
    fontSize: 21,
    letterSpacing: 0.7,
    marginTop: -12,
  },
  person: { flex: 1, gap: 4 },
  value: { fontFamily: fonts.semiBold, color: colors.textPrimary, fontSize: 15 },
  seat: { alignItems: 'center', gap: 2 },
  seatCode: { fontFamily: fonts.bold, color: colors.brandPrimary, fontSize: 19 },
  qr: {
    borderTopColor: '#BACAE0',
    borderTopWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    paddingTop: 9,
    paddingBottom: 20,
  },
  hint: { fontFamily: fonts.medium, fontSize: 12, textAlign: 'center', color: colors.textMuted },
});
