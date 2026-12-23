import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { bookingStyles as s } from './booking.styles';
import { bookingTrip, remainingHold, type BookingState, type BookingAction, seatsForTrip } from './bookingModel';
import { formatFare } from '../search/searchModel';
import { PrimaryButton } from './BookingShared';
import { AppNotice, type AppNoticeValue } from '../../shared/components/AppNotice';
import { bookingAssets as a } from './bookingAssets';

export function SeatMapScreen({
  state,
  dispatch,
  now,
  onContinue,
  ownBookedSeatIds = [],
  onOpenOwnedTicket,
}: {
  state: BookingState;
  dispatch: React.Dispatch<BookingAction>;
  now: number;
  onContinue: () => void;
  ownBookedSeatIds?: readonly string[];
  onOpenOwnedTicket?: (seatId: string) => void;
}): React.ReactElement {
  const allSeats = seatsForTrip(state.trip, state.apiSeats);
  const floors = [...new Set(allSeats.map((seat) => seat.floor))];
  // In single-deck layouts, A/B/C... can identify seat rows rather than floors.
  const twoDeckBus = allSeats.length >= 28 && floors.length === 2
    && floors.every((deck) => allSeats.filter((seat) => seat.floor === deck).length > 4);
  const compactSingleDeck = !twoDeckBus && allSeats.length < 20;
  const numericCoachRows = !twoDeckBus && allSeats.length > 0
    && allSeats.every((seat) => /^\d+[A-Z]$/.test(seat.id));
  const letterCoachRows = !twoDeckBus && allSeats.length >= 20
    && allSeats.every((seat) => /^[A-Z]\d{2,}$/.test(seat.id));
  const [floor, setFloor] = useState('A');
  const [notice, setNotice] = useState<AppNoticeValue | null>(null);
  useEffect(() => setFloor('A'), [state.trip?.id]);
  const visibleFloor = floors.includes(floor) ? floor : floors[0] ?? 'A';
  const floorSeats = twoDeckBus ? allSeats.filter((seat) => seat.floor === visibleFloor) : allSeats;
  const hasHold = state.expiresAt !== null && state.expiresAt > now;
  const vehicleTitle = allSeats.length === 34 && bookingTrip(state).vehicle.toLocaleLowerCase().includes('giường')
    ? 'Xe giường nằm 34 chỗ'
    : bookingTrip(state).vehicle;

  function seat(id: string): React.ReactNode {
    const model = allSeats.find((item) => item.id === id);
    const selected = state.seats.includes(id);
    const owned = ownBookedSeatIds.includes(id);
    const unavailable = model?.status !== 'available';
    return (
      <Pressable
        key={id}
        testID={`booking.seat.${id}`}
        accessibilityRole={owned ? 'button' : 'checkbox'}
        accessibilityLabel={`Ghế ${id}${owned ? ', vé của bạn' : unavailable ? (model?.status === 'held' ? ', đang giữ' : ', đã có người') : ''}`}
        accessibilityState={{ checked: selected, disabled: false }}
        onPress={() => {
          if (owned) {
            onOpenOwnedTicket?.(id);
            return;
          }
          if (unavailable) {
            setNotice({ variant: 'error', title: 'Không thể chọn ghế', message: 'Bạn không thể chọn ghế này' });
            return;
          }
          dispatch({ type: 'toggle', seatId: id, now });
        }}
        style={[
          s.seat,
          selected && s.seatSelected,
          model?.status === 'held' && s.seatHeld,
          model?.status === 'occupied' && s.seatOccupied,
          owned && s.seatOwned,
        ]}
      >
        <View style={[
          s.bar,
          selected && { backgroundColor: '#9EC4FF' },
          model?.status === 'held' && { backgroundColor: '#F0A614' },
          model?.status === 'occupied' && { backgroundColor: '#C7D1DE' },
          owned && s.seatOwnedBar,
        ]} />
        <Text style={[s.seatLabel, selected && { color: 'white' }, unavailable && !owned && { color: '#99A8BD' }, owned && { color: 'white' }]}>
          {id}
        </Text>
      </Pressable>
    );
  }

  const detectedCoachRows = numericCoachRows || letterCoachRows
    ? [...new Set(floorSeats.map((seat) => numericCoachRows ? seat.id.match(/^\d+/)?.[0] ?? '' : seat.id[0] ?? ''))]
        .map((rowId) => floorSeats.filter((seat) => (numericCoachRows ? seat.id.match(/^\d+/)?.[0] : seat.id[0]) === rowId))
    : undefined;
  const centeredNumericBackRow = numericCoachRows && detectedCoachRows?.at(-1)?.length === 5;
  const groupedCoachRows = centeredNumericBackRow ? detectedCoachRows?.slice(0, -1) : detectedCoachRows;
  const backRowSize = twoDeckBus
    ? Math.min(5, floorSeats.length)
    : centeredNumericBackRow
      ? 5
      : compactSingleDeck && !groupedCoachRows && floorSeats.length >= 10
      ? 5
      : 0;
  const frontSeats = floorSeats.slice(0, floorSeats.length - backRowSize);
  const rowWidth = twoDeckBus ? 3 : compactSingleDeck ? 2 : 4;
  const rows = groupedCoachRows ?? Array.from(
    { length: Math.ceil(frontSeats.length / rowWidth) },
    (_, row) => frontSeats.slice(row * rowWidth, (row + 1) * rowWidth),
  );
  const backRow = floorSeats.slice(frontSeats.length);

  return (
    <>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[s.scroll, { paddingHorizontal: 16, paddingTop: 0, paddingBottom: 12, gap: 12 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.strip}>
          <View style={s.flex}>
            <Text style={s.body}>{bookingTrip(state).origin ?? 'TP.HCM'} → {bookingTrip(state).destination ?? 'Lâm Đồng'}</Text>
            <Text style={s.small}>{bookingTrip(state).departure} · {bookingTrip(state).departureDate ?? 'Theo lịch chuyến'}</Text>
          </View>
          <View style={s.flex}>
            <Text style={[s.small, { color: '#1F63E8' }, s.right]}>{bookingTrip(state).operator}</Text>
            <Text numberOfLines={2} style={[s.small, s.right]}>{state.pickup} → {state.dropoff}</Text>
          </View>
        </View>

        <View style={[s.card, { minHeight: 508, padding: 16, paddingTop: 12, gap: 0 }]} testID="screen.FIGMA-31-89">
          <View style={s.spread}>
            <Text style={[s.title, { flex: 1 }]}>{vehicleTitle}</Text>
            <View style={s.chip}>
              <Text style={s.chipText}>{state.seats.length}/6 chỗ đã chọn</Text>
            </View>
          </View>
          <View style={[s.legend, { marginTop: 5 }]}>
            {[
              ['Trống', 'white'],
              ['Đang chọn', '#1F63E8'],
              ['Đang giữ', '#FFF2C2'],
              ['Đã có người', '#E8EDF5'],
              ['Vé của bạn', '#20A464'],
            ].map(([label, color]) => (
              <View key={label} style={s.legendItem}>
                <View style={[s.legendSquare, { backgroundColor: color }]} />
                <Text style={s.legendText}>{label}</Text>
              </View>
            ))}
          </View>
          {state.apiSeats !== undefined && state.apiSeats.length === 0 && (
            <Text style={s.small}>{state.apiSeatError ?? 'Đang tải sơ đồ ghế...'}</Text>
          )}
          {twoDeckBus && <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginTop: 9, flexGrow: 0 }}
            contentContainerStyle={s.floorTabs}
          >
            {floors.map((item) => (
              <Pressable
                key={item}
                testID={`booking.floor.${item}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: visibleFloor === item }}
                style={[s.floor, { flex: 0, width: 157 }, visibleFloor === item && s.floorActive]}
                onPress={() => setFloor(item)}
              >
                <Text style={[s.floorText, visibleFloor === item && s.floorActiveText]}>
                  {item === 'A' ? 'Tầng dưới' : 'Tầng trên'} · {item}
                </Text>
              </Pressable>
            ))}
          </ScrollView>}
          <View style={[s.seatMap, { marginTop: 17 }, compactSingleDeck && s.compactSeatMap]}>
            {twoDeckBus && <>
              <View style={[s.aisle, { left: 76, height: rows.length * 56 }]} />
              <View style={[s.aisle, { left: 195, height: rows.length * 56 }]} />
            </>}
            {rows.map((row, index) => (
              <View key={`row-${index}`} style={[s.seatRow, compactSingleDeck && s.compactSeatRow, !twoDeckBus && !compactSingleDeck && s.coachSeatRow, (numericCoachRows || letterCoachRows) && row.length < 4 && s.coachPartialRow]}>
                {row.map((item, seatIndex) => (
                  <React.Fragment key={item.id}>
                    {(numericCoachRows || letterCoachRows) && row.length >= 4 && seatIndex === 2 && <View style={s.coachAisle} />}
                    {seat(item.id)}
                  </React.Fragment>
                ))}
              </View>
            ))}
            {backRow.length > 0 && (
              <View style={[s.backSeats, compactSingleDeck && s.compactBackSeats]}>{backRow.map((item) => seat(item.id))}</View>
            )}
          </View>
        </View>
      </ScrollView>

      <View style={s.summary}>
        <View style={s.spread}>
          <Text style={s.small}>{hasHold ? 'Đang giữ ghế' : 'Thời gian giữ ghế'}</Text>
          <Text testID="booking.timer" style={s.timer}>
            {hasHold ? remainingHold(state.expiresAt!, now) : 'Chưa giữ ghế'}
          </Text>
        </View>
        <View style={s.spread}>
          <Text style={s.small}>Ghế <Text style={s.body}>{state.seats.join(', ') || 'Chưa chọn'}</Text></Text>
          <Text style={s.small}>Tổng cộng <Text style={[s.body, s.bold]}>{formatFare(state.seats.length * bookingTrip(state).fare)}</Text></Text>
        </View>
        {state.error && <Text accessibilityRole="alert" style={s.error}>{state.error}</Text>}
        <PrimaryButton testID="booking.seats.continue" label="Tiếp tục" onPress={onContinue} disabled={!state.seats.length} />
      </View>
      <AppNotice notice={notice} onClose={() => setNotice(null)} successIcon={a.paymentSuccess} />
    </>
  );
}
