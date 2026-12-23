import { bookingTrip, INITIAL_BOOKING, type BookingState } from './bookingModel';
import { useTicketPages } from './useTicketPages';
import type { TicketScope } from '../../repositories/contracts/TravelRepository';
import React, { useEffect, useRef, useState } from 'react';
import { FlatList, ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomerBottomNav, type CustomerTab } from '../../shared/components/CustomerBottomNav';
import { useSession } from '../auth/useSession';
import { useAppDependencies } from '../../app/providers/AppProviders';
import type { Ticket, Trip } from '../../domain/types';
import type { BookingReview } from '../../domain/types';
import { useIsFocused } from '@react-navigation/native';
import { vehicleLabel, type SearchTrip } from '../search/searchModel';
import { getDemoTickets, type DemoIssuedBooking } from './demoTicketRepository';
import { TicketScreen } from './TicketScreen';
import { BookingBackground, BookingHeader } from './BookingShared';
import { bookingStyles as s } from './booking.styles';
import { bookingAssets as a } from './bookingAssets';
import { SearchIcon, searchAssets } from '../search/searchAssets';
import { tripDisplayCode } from '../search/searchModel';
import { getTicketPassengerInfo, type TicketPassengerInfo } from './ticketPassengerStorage';

function ticketTime(value?: string): string {
  return value ? new Date(value).toLocaleTimeString('vi-VN', {
    hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh',
  }) : '—';
}

function apiTripCode(ticket: Ticket, trip?: Trip): string {
  if (!trip) return ticket.code;
  return tripDisplayCode({
    id: ticket.tripId,
    operator: trip?.operatorName ?? 'Nhà xe',
    initials: '',
    departure: trip
      ? new Date(trip.departureAt).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '00:00',
  });
}

function toSearchTrip(trip: Trip | undefined, tripId: string): SearchTrip {
  const departure = trip ? new Date(trip.departureAt) : undefined;
  const arrival = trip ? new Date(trip.arrivalAt) : undefined;
  const formatTime = (date?: Date): string =>
    date?.toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    }) ?? '—';
  return {
    id: tripId,
    operator: trip?.operatorName ?? 'Nhà xe',
    initials: '',
    color: '#2463EB',
    departure: formatTime(departure),
    arrival: formatTime(arrival),
    vehicle: vehicleLabel(trip?.vehicleType),
    fare: trip?.fareVnd ?? 0,
    seats: trip?.availableSeatCount ?? null,
    pickup: trip?.pickupStops[0]?.name ?? '',
    dropoff: trip?.dropoffStops.at(-1)?.name ?? '',
    origin: trip?.origin ?? 'Điểm đi',
    destination: trip?.destination ?? 'Điểm đến',
    departureDate:
      departure?.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'Asia/Ho_Chi_Minh',
      }) ?? 'Theo lịch chuyến',
    vehicleTypeCode: trip?.vehicleType,
    organizationId: trip?.organizationId,
  };
}
export function MyDemoTicketsScreen({
  onNavigate,
  onLogin,
  reviewTickets,
}: {
  onNavigate: (tab: CustomerTab) => void;
  onLogin: () => void;
  reviewTickets?: DemoIssuedBooking[];
}): React.ReactElement {
  const { session } = useSession();
  const { repository } = useAppDependencies();
  const focused = useIsFocused();
  const [filter, setFilter] = useState<TicketScope>('all');
  const pages = useTicketPages(repository, session, focused, filter);
  const { tickets: apiTickets, trips: apiTrips, counts } = pages;
  const scrolled = useRef(false);
  const [details, setDetails] = useState<Ticket[]>([]);
  const [detailError, setDetailError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [selectedApiTicket, setSelectedApiTicket] = useState<Ticket | null>(null);
  const [selectedBookingReview, setSelectedBookingReview] = useState<BookingReview | null>(null);
  const [selectedPassengerInfo, setSelectedPassengerInfo] = useState<TicketPassengerInfo[]>([]);
  useEffect(() => {
    setSelectedApiTicket(null);
    setFilter('all');
  }, [session?.accountId]);
  useEffect(() => {
    if (!focused || !session || !selectedApiTicket || repository.kind !== 'http') return;
    let active = true;
    const { bookingId } = selectedApiTicket;
    setDetails([]);
    setDetailError(false);
    void repository.getBookingTickets?.(session, bookingId).then((result) => {
      if (!active) return;
      if (result.ok && result.value.length) setDetails(result.value);
      else setDetailError(true);
    });
    setSelectedBookingReview(null);
    setSelectedPassengerInfo([]);
    void repository.getBookingReview(bookingId, session).then((result) => {
      if (active && result.ok) setSelectedBookingReview(result.value);
    });
    void getTicketPassengerInfo(session.accountId, bookingId).then((info) => {
      if (active) setSelectedPassengerInfo(info);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [selectedApiTicket, focused, session, repository, retry]);
  const tickets = reviewTickets ?? (session ? getDemoTickets(session.accountId) : []);
  const [selected, setSelected] = useState<DemoIssuedBooking | null>(null);
  const past = tickets.filter((t) => t.journeyStatus === 'past');
  const upcoming = tickets.filter((t) => t.journeyStatus !== 'past');
  const visible = filter === 'past' ? past : filter === 'upcoming' ? upcoming : tickets;
  if (repository.kind === 'http') {
    const grouped = new Map<string, Ticket[]>();
    for (const ticket of apiTickets) {
      const group = grouped.get(ticket.bookingId);
      if (group) group.push(ticket);
      else grouped.set(ticket.bookingId, [ticket]);
    }
    const selectedBookingTickets = details;
    const selectedTrip = selectedApiTicket ? apiTrips[selectedApiTicket.tripId] : undefined;
    const ticketPassengers = Object.fromEntries(
      selectedBookingTickets.map((ticket) => {
        const cached = selectedPassengerInfo.find(
          (passenger) => passenger.seatId === ticket.seatId,
        );
        const reviewed = selectedBookingReview?.passengers.find(
          (passenger) =>
            ticket.journey ? passenger.seatId === ticket.journey.seatId : passenger.fullName === ticket.passengerName,
        );
        return [
          ticket.seatId,
          {
            fullName:
              ticket.passengerName ?? reviewed?.fullName ?? cached?.fullName ?? 'Hành khách',
            phone: cached?.phone ?? reviewed?.phone ?? ticket.bookingPhone ?? '',
          },
        ];
      }),
    );
    const apiDetailState: BookingState = {
      ...INITIAL_BOOKING,
      stage: 'ticket',
      trip: selectedApiTicket ? toSearchTrip(selectedTrip, selectedApiTicket.tripId) : undefined,
      apiBookingId: selectedApiTicket?.bookingId,
      apiTickets: selectedBookingTickets,
      seats: selectedBookingTickets.map((ticket) => ticket.seatId),
      passengers: ticketPassengers,
      pickup: 'Theo xác nhận đặt vé',
      dropoff: 'Theo xác nhận đặt vé',
    };
    return (
      <View style={s.root}>
        <BookingBackground />
        <SafeAreaView style={{ flex: 1 }}>
          <View style={s.content}>
            {selectedApiTicket ? (
              <>
                <BookingHeader title="Vé điện tử" blue onBack={() => setSelectedApiTicket(null)} />
                {detailError ? (
                  <Pressable style={s.button} accessibilityRole="button" onPress={() => setRetry((value) => value + 1)}>
                    <Text style={s.buttonText}>Tải lại chi tiết vé</Text>
                  </Pressable>
                ) : !details.length ? <ActivityIndicator /> : <TicketScreen
                  key={selectedApiTicket.bookingId}
                  state={apiDetailState}
                  apiTrip={selectedTrip}
                  onReturnToList={() => setSelectedApiTicket(null)}
                  onTicketsUpdated={() => {
                    pages.reset();
                    setRetry((value) => value + 1);
                  }}
                />}
              </>
            ) : (
              <>
                <View style={styles.header}>
                  <View style={s.spread}>
                    <View style={{ width: 40 }} />
                    <Text style={styles.title}>Vé</Text>
                    <Text style={styles.white}>{counts.all} vé</Text>
                  </View>
                  <View style={s.row}>
                    {[
                      ['all', 'Tất cả', counts.all],
                      ['upcoming', 'Sắp tới', counts.upcoming],
                      ['past', 'Lịch sử', counts.past],
                    ].map(([key, label, count]) => (
                      <Pressable
                        key={key}
                        testID={`tickets.filter.${key}`}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: filter === key }}
                        style={[styles.filter, filter === key && { backgroundColor: 'white' }]}
                        onPress={() => setFilter(key as TicketScope)}
                      >
                        <Text style={[styles.white, filter === key && { color: '#164AAB' }]}>
                          {label} {count}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
                <FlatList
                  key={filter}
                  testID="screen.FIGMA-635-45"
                  contentContainerStyle={styles.list}
                  data={[...grouped.values()]}
                  keyExtractor={(items) => items[0]!.bookingId}
                  initialNumToRender={5}
                  windowSize={5}
                  onScrollBeginDrag={({ nativeEvent }) => {
                    const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
                    const remaining = contentSize.height - contentOffset.y - layoutMeasurement.height;
                    scrolled.current = remaining < 80;
                    if (remaining <= 8 && pages.hasMore && !pages.loading && !pages.error) {
                      scrolled.current = false;
                      void pages.load();
                    }
                  }}
                  scrollEventThrottle={32}
                  onScroll={({ nativeEvent }) => {
                    if (!scrolled.current || !pages.hasMore || pages.loading || pages.error) return;
                    const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
                    if (contentSize.height - contentOffset.y - layoutMeasurement.height > 8) return;
                    scrolled.current = false;
                    void pages.load();
                  }}
                  ListEmptyComponent={!session ? (
                    <Pressable accessibilityRole="button" onPress={onLogin} style={s.button}>
                      <Text style={s.buttonText}>Đăng nhập để xem vé</Text>
                    </Pressable>
                  ) : pages.loading || pages.error ? null : (
                    <View style={styles.card}><Text style={s.title}>Chưa có vé</Text></View>
                  )}
                  ListFooterComponent={pages.loading ? (
                    <ActivityIndicator accessibilityLabel="Đang tải vé" color="#164AAB" style={styles.spinner} />
                  ) : pages.error || pages.hasMore ? (
                    <View style={{ gap: 10 }}>
                      {pages.error && <Text accessibilityRole="alert" style={s.body}>{pages.error}</Text>}
                      <Pressable accessibilityRole="button" testID="tickets.more" style={styles.more}
                        onPress={() => { scrolled.current = false; void pages.load(); }}>
                        <Text style={styles.moreText}>
                          {pages.error ? 'Thử lại' : `Xem thêm · ${apiTickets.length}/${counts[filter]} vé`}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                  renderItem={({ item: bookingTickets }) => {
                      const ticket = bookingTickets[0]!;
                      const trip = apiTrips[ticket.tripId];
                      return (
                        <Pressable
                          key={ticket.id}
                          testID={`tickets.open.${ticket.id}`}
                          accessibilityRole="button"
                          style={styles.card}
                          onPress={() => {
                            setSelectedBookingReview(null);
                            setSelectedPassengerInfo([]);
                            setDetails([]);
                            setDetailError(false);
                            setSelectedApiTicket(ticket);
                          }}
                        >
                          <View style={s.spread}>
                            <Image
                              source={a.logo}
                              style={{ width: 64, height: 20 }}
                              resizeMode="contain"
                            />
                            <View
                              style={[
                                s.issued,
                                {
                                  backgroundColor:
                                    ticket.status === 'issued' ? '#E7F8EF' : '#EDF0F5',
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  s.issuedText,
                                  { color: ticket.status === 'issued' ? '#16864A' : '#637894' },
                                ]}
                              >
                                {({
                                  issued: trip && Date.parse(trip.arrivalAt) < Date.now() ? 'Đã qua' : 'Sắp đi',
                                  checkedIn: 'Đã lên xe', used: 'Đã sử dụng',
                                  cancelled: 'Đã hủy', refunded: 'Đã hoàn tiền',
                                })[ticket.status]}
                              </Text>
                            </View>
                          </View>
                          <View style={styles.routeRow}>
                            <View style={s.flex}>
                              <Text style={s.body}>{ticketTime(trip?.departureAt)}</Text>
                              <Text style={styles.city} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                                {trip?.origin ?? 'Điểm đi'}
                              </Text>
                            </View>
                            <View style={styles.ticketRoute}>
                              <View style={styles.ticketRouteLine} />
                              <SearchIcon source={searchAssets.bus} width={25} height={17} />
                            </View>
                            <View style={s.flex}>
                              <Text style={[s.body, s.right]}>{ticketTime(trip?.arrivalAt)}</Text>
                              <Text style={[styles.city, s.right]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                                {trip?.destination ?? 'Điểm đến'}
                              </Text>
                            </View>
                          </View>
                          <View style={styles.divider} />
                          <View style={s.spread}>
                            <Text style={s.body}>{ticket.journey?.bookingCode ?? apiTripCode(ticket, trip)}</Text>
                            <Text style={s.small}>
                              {trip ? new Date(trip.departureAt).toLocaleDateString('vi-VN') : ''}
                            </Text>
                            <Text style={styles.seats}>
                              Ghế {bookingTickets.map((item) => item.seatId).join(' · ')}
                            </Text>
                          </View>
                        </Pressable>
                      );
                  }}
                />
              </>
            )}
            <View style={s.footerNav}>
              <CustomerBottomNav
                active="tickets"
                onNavigate={(tab) => {
                  if (tab === 'tickets') setSelectedApiTicket(null);
                  else onNavigate(tab);
                }}
              />
            </View>
          </View>
        </SafeAreaView>
      </View>
    );
  }
  return (
    <View style={s.root}>
      <BookingBackground />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={s.content}>
          {selected ? (
            <>
              <BookingHeader title="Vé điện tử" blue onBack={() => setSelected(null)} />
              <TicketScreen
                key={selected.id}
                state={selected.booking}
                cancellationEligible={selected.journeyStatus !== 'past'}
                onReturnToList={() => setSelected(null)}
              />
            </>
          ) : (
            <>
              <View style={styles.header}>
                <View style={s.spread}>
                  <View style={{ width: 40 }} />
                  <Text style={styles.title}>Vé</Text>
                  <Text style={styles.white}>{tickets.length} vé</Text>
                </View>
                <View style={s.row}>
                  {[
                    ['all', 'Tất cả', tickets.length],
                    ['upcoming', 'Sắp tới', upcoming.length],
                    ['past', 'Đã đi', past.length],
                  ].map(([key, label, count]) => (
                    <Pressable
                      key={key}
                      testID={`tickets.filter.${key}`}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: filter === key }}
                      style={[styles.filter, filter === key && { backgroundColor: 'white' }]}
                      onPress={() => setFilter(key as TicketScope)}
                    >
                      <Text style={[styles.white, filter === key && { color: '#164AAB' }]}>
                        {label} {count}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <ScrollView testID="screen.FIGMA-635-45" contentContainerStyle={styles.list}>
                {!session && !reviewTickets ? (
                  <Pressable accessibilityRole="button" onPress={onLogin} style={s.button}>
                    <Text style={s.buttonText}>Đăng nhập để xem vé</Text>
                  </Pressable>
                ) : visible.length ? (
                  visible.map((t) => (
                    <Pressable
                      key={t.id}
                      testID={`tickets.open.${t.id}`}
                      accessibilityRole="button"
                      style={styles.card}
                      onPress={() => setSelected(t)}
                    >
                      <View style={s.spread}>
                        <Image
                          source={a.logo}
                          style={{ width: 64, height: 20 }}
                          resizeMode="contain"
                        />
                        <View style={s.issued}>
                          <Text style={s.issuedText}>
                            {t.booking.cancelledSeats?.length === t.booking.seats.length
                              ? 'Đã hủy'
                              : t.journeyStatus === 'past'
                                ? 'Đã đi'
                                : 'Sắp đi'}
                          </Text>
                        </View>
                      </View>
                      <View style={s.row}>
                        <View style={s.flex}>
                          <Text style={s.body}>{bookingTrip(t.booking).departure}</Text>
                          <Text style={s.routeTitle}>{t.booking.trip?.origin ?? 'TP.HCM'}</Text>
                          <Text style={s.small}>{t.booking.pickup}</Text>
                        </View>
                        <Image
                          source={a.route}
                          style={{ width: 102, height: 28 }}
                          resizeMode="contain"
                        />
                        <View style={s.flex}>
                          <Text style={[s.body, s.right]}>{bookingTrip(t.booking).arrival}</Text>
                          <Text style={[s.routeTitle, s.right]}>{t.booking.trip?.destination ?? 'Lâm Đồng'}</Text>
                          <Text style={[s.small, s.right]}>{t.booking.dropoff}</Text>
                        </View>
                      </View>
                      <View style={styles.divider} />
                      <View style={s.spread}>
                        <Text style={s.body}>{bookingTrip(t.booking).id}</Text>
                        <Text style={s.small}>{t.booking.trip?.departureDate ?? 'Theo lịch chuyến'}</Text>
                        <Text style={styles.seats}>Ghế {t.booking.seats.join(' · ')}</Text>
                      </View>
                    </Pressable>
                  ))
                ) : (
                  <View style={styles.card}>
                    <View style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
                      <View
                        style={{
                          width: 64,
                          height: 64,
                          borderRadius: 32,
                          backgroundColor: '#EDF4FF',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Image source={a.ticket} style={{ width: 28, height: 28 }} />
                      </View>
                      <Text style={s.title}>
                        {filter === 'past' ? 'Chưa có hành trình đã đi' : 'Chưa có vé ở đây'}
                      </Text>
                      <Text style={[s.small, { textAlign: 'center', lineHeight: 19 }]}>
                        Những chuyến đi đã hoàn thành sẽ được lưu tại đây để bạn dễ dàng xem lại.
                      </Text>
                    </View>
                  </View>
                )}
              </ScrollView>
            </>
          )}
          <View style={s.footerNav}>
            <CustomerBottomNav
              active="tickets"
              onNavigate={(tab) => {
                if (tab === 'tickets') setSelected(null);
                else onNavigate(tab);
              }}
            />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}
const styles = StyleSheet.create({
  header: { padding: 20, gap: 22 },
  title: { fontFamily: 'Be Vietnam Pro Bold', fontSize: 24, color: 'white' },
  white: { fontFamily: 'Be Vietnam Pro SemiBold', fontSize: 11, color: 'white' },
  filter: {
    flex: 1,
    borderRadius: 19,
    paddingVertical: 12,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(255,255,255,0.13)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
  },
  list: { paddingHorizontal: 20, gap: 14, paddingBottom: 24 },
  card: {
    backgroundColor: 'white',
    borderRadius: 22,
    padding: 18,
    gap: 14,
    minHeight: 164,
    boxShadow: '0px 7px 18px rgba(10,31,71,0.10)',
  },
  cancelActionCard: {
    backgroundColor: 'white',
    borderRadius: 22,
    padding: 8,
    boxShadow: '0px 7px 18px rgba(10,31,71,0.10)',
  },
  divider: { borderBottomWidth: 1, borderStyle: 'dashed', borderColor: '#D5E2F5' },
  seats: { fontFamily: 'Be Vietnam Pro SemiBold', fontSize: 10, color: '#2C6BED', flexShrink: 1 },
  spinner: { paddingVertical: 16 },
  more: { backgroundColor: 'white', paddingVertical: 14, alignItems: 'center', borderRadius: 14, borderWidth: 1, borderColor: '#C9DAFF' },
  moreText: { fontFamily: 'Be Vietnam Pro SemiBold', color: '#164AAB', fontSize: 14 },
  routeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  city: { ...s.routeTitle, fontSize: 18, lineHeight: 24, marginTop: 3 },
  ticketRoute: { width: 54, marginTop: 9, height: 28, alignItems: 'center', justifyContent: 'center' },
  ticketRouteLine: {
    position: 'absolute',
    width: 54,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#7EA8F5',
  },
});
