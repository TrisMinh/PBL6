import { bookingTrip, INITIAL_BOOKING, type BookingState } from './bookingModel';
import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomerBottomNav, type CustomerTab } from '../../shared/components/CustomerBottomNav';
import { useSession } from '../auth/useSession';
import { useAppDependencies } from '../../app/providers/AppProviders';
import type { Ticket, Trip } from '../../domain/types';
import type { BookingReview } from '../../domain/types';
import type { SearchTrip } from '../search/searchModel';
import { getDemoTickets, type DemoIssuedBooking } from './demoTicketRepository';
import { TicketScreen } from './TicketScreen';
import { BookingBackground, BookingHeader } from './BookingShared';
import { bookingStyles as s } from './booking.styles';
import { bookingAssets as a } from './bookingAssets';
import { SearchIcon, searchAssets } from '../search/searchAssets';
import { tripDisplayCode } from '../search/searchModel';
import { getTicketPassengerInfo, type TicketPassengerInfo } from './ticketPassengerStorage';

function apiTripCode(ticket: Ticket, trip?: Trip): string {
  return tripDisplayCode({
    id: ticket.tripId,
    operator: trip?.operatorName ?? 'BLUE Express',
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
    }) ?? '00:00';
  return {
    id: tripId,
    operator: trip?.operatorName ?? 'BLUE Express',
    initials: '',
    color: '#2463EB',
    departure: formatTime(departure),
    arrival: formatTime(arrival),
    vehicle: trip?.vehicleType ?? 'Theo chuyến',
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
  const [apiTickets, setApiTickets] = useState<Ticket[]>([]);
  const [apiTrips, setApiTrips] = useState<Record<string, Trip>>({});
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [selectedApiTicket, setSelectedApiTicket] = useState<Ticket | null>(null);
  const [selectedBookingReview, setSelectedBookingReview] = useState<BookingReview | null>(null);
  const [selectedPassengerInfo, setSelectedPassengerInfo] = useState<TicketPassengerInfo[]>([]);
  const tickets = reviewTickets ?? (session ? getDemoTickets(session.accountId) : []);
  const [selected, setSelected] = useState<DemoIssuedBooking | null>(null);
  const [filter, setFilter] = useState('all');
  const past = tickets.filter((t) => t.journeyStatus === 'past');
  const upcoming = tickets.filter((t) => t.journeyStatus !== 'past');
  const visible = filter === 'past' ? past : filter === 'upcoming' ? upcoming : tickets;
  useEffect(() => {
    if (repository.kind !== 'http' || !session || session.role !== 'customer') return;
    let active = true;
    setApiLoading(true);
    void repository
      .getTickets(session)
      .then(async (result) => {
        if (!active) return;
        if (!result.ok) {
          setApiError(result.message);
          return;
        }
        setApiTickets(result.value);
        const tripIds = [...new Set(result.value.map((ticket) => ticket.tripId))];
        const trips = await Promise.all(
          tripIds.map(async (id) => [id, await repository.getTrip(id)] as const),
        );
        if (!active) return;
        setApiTrips(
          Object.fromEntries(trips.flatMap(([id, trip]) => (trip.ok ? [[id, trip.value]] : []))),
        );
        setApiError(null);
      })
      .catch((error: unknown) => {
        if (active)
          setApiError(error instanceof Error ? error.message : 'Không tải được danh sách vé.');
      })
      .finally(() => {
        if (active) setApiLoading(false);
      });
    return () => {
      active = false;
    };
  }, [repository, session]);
  if (repository.kind === 'http') {
    const apiPast = apiTickets.filter((ticket) => {
      const trip = apiTrips[ticket.tripId];
      return Boolean(trip && Date.parse(trip.arrivalAt) < Date.now());
    });
    const apiUpcoming = apiTickets.filter((ticket) => !apiPast.includes(ticket));
    const apiVisible =
      filter === 'past' ? apiPast : filter === 'upcoming' ? apiUpcoming : apiTickets;
    const visibleBookings = [
      ...new Map(
        apiVisible.map((ticket) => [
          ticket.bookingId,
          apiVisible.filter((item) => item.bookingId === ticket.bookingId),
        ]),
      ).values(),
    ];
    const selectedBookingTickets = selectedApiTicket
      ? apiTickets.filter((ticket) => ticket.bookingId === selectedApiTicket.bookingId)
      : [];
    const selectedTrip = selectedApiTicket ? apiTrips[selectedApiTicket.tripId] : undefined;
    const ticketPassengers = Object.fromEntries(
      selectedBookingTickets.map((ticket) => {
        const cached = selectedPassengerInfo.find(
          (passenger) => passenger.seatId === ticket.seatId,
        );
        const reviewed = selectedBookingReview?.passengers.find(
          (passenger) =>
            passenger.seatId === ticket.seatId || passenger.fullName === ticket.passengerName,
        );
        return [
          ticket.seatId,
          {
            fullName:
              cached?.fullName ?? ticket.passengerName ?? reviewed?.fullName ?? 'Hành khách',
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
      pickup: selectedTrip?.pickupStops[0]?.name ?? 'Theo xác nhận booking',
      dropoff: selectedTrip?.dropoffStops.at(-1)?.name ?? 'Theo xác nhận booking',
    };
    return (
      <View style={s.root}>
        <BookingBackground />
        <SafeAreaView style={{ flex: 1 }}>
          <View style={s.content}>
            {selectedApiTicket ? (
              <>
                <BookingHeader title="Vé điện tử" blue onBack={() => setSelectedApiTicket(null)} />
                <TicketScreen
                  key={selectedApiTicket.bookingId}
                  state={apiDetailState}
                  apiTrip={selectedTrip}
                  onReturnToList={() => setSelectedApiTicket(null)}
                  onTicketsUpdated={() => {
                    if (!session) return;
                    void repository.getTickets(session).then((result) => {
                      if (result.ok) setApiTickets(result.value);
                    });
                  }}
                />
              </>
            ) : (
              <>
                <View style={styles.header}>
                  <View style={s.spread}>
                    <View style={{ width: 40 }} />
                    <Text style={styles.title}>Vé</Text>
                    <Text style={styles.white}>{apiTickets.length} vé</Text>
                  </View>
                  <View style={s.row}>
                    {[
                      ['all', 'Tất cả', apiTickets.length],
                      ['upcoming', 'Sắp tới', apiUpcoming.length],
                      ['past', 'Đã đi', apiPast.length],
                    ].map(([key, label, count]) => (
                      <Pressable
                        key={key}
                        testID={`tickets.filter.${key}`}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: filter === key }}
                        style={[styles.filter, filter === key && { backgroundColor: 'white' }]}
                        onPress={() => setFilter(String(key))}
                      >
                        <Text style={[styles.white, filter === key && { color: '#164AAB' }]}>
                          {label} {count}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
                <ScrollView testID="screen.FIGMA-635-45" contentContainerStyle={styles.list}>
                  {!session ? (
                    <Pressable accessibilityRole="button" onPress={onLogin} style={s.button}>
                      <Text style={s.buttonText}>Đăng nhập để xem vé</Text>
                    </Pressable>
                  ) : apiLoading ? (
                    <Text style={s.body}>Đang tải vé…</Text>
                  ) : apiError ? (
                    <Text accessibilityRole="alert" style={s.body}>
                      {apiError}
                    </Text>
                  ) : apiVisible.length ? (
                    visibleBookings.map((bookingTickets) => {
                      const ticket = bookingTickets[0]!;
                      const trip = apiTrips[ticket.tripId];
                      return (
                        <Pressable
                          key={ticket.id}
                          testID={`tickets.open.${ticket.id}`}
                          accessibilityRole="button"
                          style={styles.card}
                          onPress={async () => {
                            if (!session) return;
                            const detail = await repository.getTicket(ticket.id, session);
                            setSelectedApiTicket(detail.ok ? detail.value : ticket);
                            const ticketDetail = detail.ok ? detail.value : ticket;
                            const bookingReview = await repository.getBookingReview(
                              ticketDetail.bookingId,
                              session,
                            );
                            setSelectedBookingReview(bookingReview.ok ? bookingReview.value : null);
                            setSelectedPassengerInfo(
                              await getTicketPassengerInfo(
                                session.accountId,
                                ticketDetail.bookingId,
                              ),
                            );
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
                                {ticket.status === 'issued' ? 'Sắp đi' : ticket.status}
                              </Text>
                            </View>
                          </View>
                          <View style={s.row}>
                            <View style={s.flex}>
                              <Text style={s.body}>
                                {trip
                                  ? new Date(trip.departureAt).toLocaleTimeString('vi-VN', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : '—'}
                              </Text>
                              <Text style={s.routeTitle}>{trip?.origin ?? 'Điểm đi'}</Text>
                            </View>
                            <View style={styles.ticketRoute}>
                              <View style={styles.ticketRouteLine} />
                              <SearchIcon source={searchAssets.bus} width={25} height={17} />
                            </View>
                            <View style={s.flex}>
                              <Text style={[s.body, s.right]}>
                                {trip
                                  ? new Date(trip.arrivalAt).toLocaleTimeString('vi-VN', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : '—'}
                              </Text>
                              <Text style={[s.routeTitle, s.right]}>
                                {trip?.destination ?? 'Điểm đến'}
                              </Text>
                            </View>
                          </View>
                          <View style={styles.divider} />
                          <View style={s.spread}>
                            <Text style={s.body}>{apiTripCode(ticket, trip)}</Text>
                            <Text style={s.small}>
                              {trip ? new Date(trip.departureAt).toLocaleDateString('vi-VN') : ''}
                            </Text>
                            <Text style={styles.seats}>
                              Ghế {bookingTickets.map((item) => item.seatId).join(' · ')}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })
                  ) : (
                    <View style={styles.card}>
                      <Text style={s.title}>Chưa có vé</Text>
                    </View>
                  )}
                </ScrollView>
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
                      onPress={() => setFilter(String(key))}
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
                          <Text style={s.routeTitle}>TP.HCM</Text>
                          <Text style={s.small}>Miền Đông mới</Text>
                        </View>
                        <Image
                          source={a.route}
                          style={{ width: 102, height: 28 }}
                          resizeMode="contain"
                        />
                        <View style={s.flex}>
                          <Text style={[s.body, s.right]}>{bookingTrip(t.booking).arrival}</Text>
                          <Text style={[s.routeTitle, s.right]}>Lâm Đồng</Text>
                          <Text style={[s.small, s.right]}>Trung tâm Lâm Đồng</Text>
                        </View>
                      </View>
                      <View style={styles.divider} />
                      <View style={s.spread}>
                        <Text style={s.body}>{bookingTrip(t.booking).id}</Text>
                        <Text style={s.small}>28/08/2026</Text>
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
  ticketRoute: { width: 76, height: 28, alignItems: 'center', justifyContent: 'center' },
  ticketRouteLine: {
    position: 'absolute',
    width: 68,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#7EA8F5',
  },
});
