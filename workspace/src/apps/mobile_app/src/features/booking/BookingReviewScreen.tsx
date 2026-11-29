import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { bookingStyles as s } from './booking.styles';
import { bookingTrip, tripDuration } from './bookingModel';
import type { BookingState } from './bookingModel';
import { PrimaryButton } from './BookingShared';

export function BookingReviewScreen({
  state,
  busy,
  onBack,
  onPay,
}: {
  state: BookingState;
  busy: boolean;
  onBack: () => void;
  onPay: () => void;
}): React.ReactElement {
  const trip = bookingTrip(state);
  const total = state.apiHold?.totalVnd ?? trip.fare * state.seats.length;
  const date = trip.departureDate ?? 'Ngày theo chuyến';
  return (
    <ScrollView contentContainerStyle={[s.scroll, { paddingTop: 0 }]} testID="screen.booking.review">
      <View style={s.ticket}>
        <View style={s.spread}>
          <Text style={s.title}>{trip.origin ?? 'TP.HCM'} → {trip.destination ?? 'Điểm đến'}</Text>
          <Text style={s.small}>{trip.operator}</Text>
        </View>
        <Text style={s.body}>{date} · {trip.departure} – {trip.arrival} · {tripDuration(trip.departure, trip.arrival)}</Text>
        <View style={s.detailGrid}>
          <View style={s.detail}><Text style={s.small}>Loại xe</Text><Text style={s.body}>{trip.vehicle}</Text></View>
          <View style={s.detail}><Text style={s.small}>Hành khách</Text><Text style={s.body}>{state.seats.length} người</Text></View>
          <View style={s.detail}><Text style={s.small}>Điểm đón</Text><Text style={s.body}>{state.pickup}</Text></View>
          <View style={s.detail}><Text style={s.small}>Điểm trả</Text><Text style={s.body}>{state.dropoff}</Text></View>
        </View>
        <View style={s.divider} />
        <Text style={s.title}>Thông tin hành khách</Text>
        {state.seats.map((seat) => (
          <View key={seat} style={s.passenger}>
            <View style={s.flex}>
              <Text style={s.body}>{state.passengers[seat]?.fullName}</Text>
              <Text style={s.small}>{state.passengers[seat]?.phone}</Text>
            </View>
            <Text style={s.body}>Ghế {seat}</Text>
          </View>
        ))}
        <View style={s.divider} />
        <View style={s.spread}>
          <View><Text style={s.small}>Giá vé</Text><Text style={s.body}>{trip.fare.toLocaleString('vi-VN')} đ × {state.seats.length}</Text></View>
          <View style={{ alignItems: 'flex-end' }}><Text style={s.small}>Tổng thanh toán</Text><Text style={[s.title, { color: '#1F63E8' }]}>{total.toLocaleString('vi-VN')} đ</Text></View>
        </View>
        {state.error ? <Text accessibilityRole="alert" style={s.error}>{state.error}</Text> : null}
      </View>
      <PrimaryButton testID="booking.review.pay" label={busy ? 'Đang tạo thanh toán…' : 'Thanh toán'} disabled={busy} onPress={onPay} />
      <PrimaryButton testID="booking.review.edit" label="Chỉnh sửa thông tin" onPress={onBack} />
    </ScrollView>
  );
}
