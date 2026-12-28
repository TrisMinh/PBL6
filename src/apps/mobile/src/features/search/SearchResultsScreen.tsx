import { useLiveRoutes } from '../../shared/components/useLiveRoutes';
import {
  TripSearchPickers,
  initialSelection as getInitialSelection,
  type TripSelection,
} from '../../shared/components/TripSearchPickers';
import { CustomerBottomNav } from '../../shared/components/CustomerBottomNav';
import React, { useEffect, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { Alert, FlatList, Image, Pressable, Text, View, StyleSheet, type ViewToken } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  INITIAL_FILTERS,
  demoTripsFor,
  vehicleLabel,
  filterTrips,
  tripDisplayCode,
  formatFare,
  type SearchTrip,
  emptySearchMessage,
} from './searchModel';
import { SearchFilterSheet } from './SearchFilterSheet';
import { SearchIcon, searchAssets as a } from './searchAssets';
import { searchStyles as s } from './search.styles';
import { useAppDependencies } from '../../app/providers/AppProviders';
import { useSession } from '../auth/useSession';
function TripCard({
  trip,
  originLabel,
  destinationLabel,
  onSelect,
  seatCountUnavailable = false,
}: {
  trip: SearchTrip;
  originLabel: string;
  destinationLabel: string;
  onSelect?: (trip: SearchTrip) => void;
  seatCountUnavailable?: boolean;
}): React.ReactElement {
  const [geometry, setGeometry] = useState({ width: 350, height: 154 });
  const displayReference = tripDisplayCode(trip);
  return (
    <Pressable
      testID={`search.trip.${trip.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${trip.operator}, ${trip.departure}, ${trip.vehicle}, ${formatFare(trip.fare)}`}
      onPress={() =>
        onSelect
          ? onSelect(trip)
          : Alert.alert(
              'Chọn chuyến',
              `Bạn đã chọn chuyến ${trip.operator}, khởi hành lúc ${trip.departure}.`,
            )
      }
      onLayout={(event) =>
        setGeometry({
          width: event.nativeEvent.layout.width,
          height: event.nativeEvent.layout.height,
        })
      }
      style={s.card}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image
          source={a.background}
          style={{
            width: geometry.width,
            height: geometry.height,
          }}
          resizeMode="stretch"
        />
      </View>
      <View style={s.cardTop}>
        {trip.operator === 'BLUE Express' ? (
          <Image source={a.logo} style={{ width: 78, height: 24 }} resizeMode="contain" />
        ) : (
          <>
            <View style={[s.mark, { backgroundColor: trip.color }]}>
              <Text style={s.markText}>{trip.initials}</Text>
            </View>
            <Text style={s.operator}>{trip.operator}</Text>
          </>
        )}
        {(trip.id === 'BL201' || trip.operator === 'BLUE Express') && (
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <View style={s.recommend}>
              <Text style={s.recommendText}>Đề xuất</Text>
            </View>
          </View>
        )}
      </View>
      <View style={s.tripRow}>
        <View style={s.endpoint}>
          <Text style={s.time}>{trip.departure}</Text>
          <Text style={s.city}>{originLabel}</Text>
          <Text style={s.stop}>{trip.pickup}</Text>
        </View>
        <View style={s.connector}>
          <View style={s.line}>
            <SearchIcon source={a.line} width={102} height={2} />
          </View>
          <SearchIcon source={a.bus} width={26} height={17} />
          <View style={s.seat}>
            <Text style={s.seatText}>{trip.seats === null ? seatCountUnavailable ? 'M\u1edf chuy\u1ebfn xem ch\u1ed7' : '\u0110ang c\u1eadp nh\u1eadt ch\u1ed7' : 'C\u00f2n ' + trip.seats + ' ch\u1ed7'}</Text>
          </View>
        </View>
        <View style={[s.endpoint, s.right]}>
          <Text style={s.time}>{trip.arrival}</Text>
          <Text style={s.city}>{destinationLabel}</Text>
          <Text style={s.stop}>{trip.dropoff}</Text>
        </View>
      </View>
      <SearchIcon source={a.divider} width="100%" height={1} />
      <View style={s.bottomRow}>
        <Text style={s.tripCode}>{displayReference}</Text>
        <Text style={s.vehicle}>{trip.vehicle}</Text>
        <Text style={s.fare}>{formatFare(trip.fare)}</Text>
      </View>
    </Pressable>
  );
}
export function SearchResultsScreen({
  onBack,
  onHome,
  onTickets,
  onAccount,
  onSelectTrip,
  initialFilterOpen = false,
  initialSelection,
}: {
  onBack?: () => void;
  onHome?: () => void;
  onTickets?: () => void;
  onAccount?: () => void;
  onSelectTrip?: (trip: SearchTrip) => void;
  initialFilterOpen?: boolean;
  initialSelection?: TripSelection;
}): React.ReactElement {
  const { repository } = useAppDependencies();
  const { session } = useSession();
  const [filters, setFilters] = useState({ ...INITIAL_FILTERS });
  const [sheet, setSheet] = useState<'all' | 'vehicle' | null>(initialFilterOpen ? 'all' : null);
  const [selection, setSelection] = useState(() => initialSelection ?? getInitialSelection(repository.kind === 'http'));
  const [apiTrips, setApiTrips] = useState<SearchTrip[]>([]);
  const [seatCountUnavailable, setSeatCountUnavailable] = useState<Record<string, boolean>>({});
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const resultsListRef = useRef<FlatList<SearchTrip>>(null);
  const apiFilterIds = useRef({ vehicles: new Map<string, string>(), operators: new Map<string, string>() });
  const seatCountRequests = useRef(new Set<string>());
  const viewContext = useRef({ repository, session });
  viewContext.current = { repository, session };
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 10 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const { repository: currentRepository, session: currentSession } = viewContext.current;
    if (currentRepository.kind !== 'http' || !currentSession) return;
    for (const token of viewableItems) {
      const visibleTrip = token.item as SearchTrip | undefined;
      if (!visibleTrip?.id || seatCountRequests.current.has(visibleTrip.id)) continue;
      seatCountRequests.current.add(visibleTrip.id);
      void currentRepository.getSeats(visibleTrip.id, currentSession ?? undefined).then((result) => {
        if (result.ok) {
          const freeCount = result.value.filter((seat) => seat.state === 'available').length;
          setApiTrips((current) => current.map((trip) => trip.id === visibleTrip.id ? { ...trip, seats: freeCount } : trip));
        } else {
          setSeatCountUnavailable((current) => ({ ...current, [visibleTrip.id]: true }));
        }
      }).catch(() => setSeatCountUnavailable((current) => ({ ...current, [visibleTrip.id]: true })));
    }
  }).current;
  const [picker, setPicker] = useState<'origin' | 'destination' | 'date' | null>(null);
  const catalogue = useLiveRoutes(repository, selection.origin, picker === 'destination');
  const isProductionApi = repository.kind === 'http';
  const isFocused = useIsFocused();
  useEffect(() => {
    if (!isProductionApi || !isFocused) return;
    let active = true;
    setApiLoading(true);
    setApiError(null);
    setApiTrips([]);
    setSeatCountUnavailable({});
    seatCountRequests.current.clear();
    void repository.search({
      origin: selection.origin,
      destination: selection.destination,
      departureDate: selection.departureDate,
      passengerCount: 1,
      ...(filters.vehicle && apiFilterIds.current.vehicles.has(filters.vehicle) ? { busType: apiFilterIds.current.vehicles.get(filters.vehicle) } : {}),
      ...(filters.operator && apiFilterIds.current.operators.has(filters.operator) ? { organizationId: apiFilterIds.current.operators.get(filters.operator) } : {}),
      ...(filters.pickup ? { pickupStopId: filters.pickup } : {}),
      ...(filters.dropoff ? { dropoffStopId: filters.dropoff } : {}),
      ...(filters.minFare ? { minFareVnd: Number(filters.minFare) } : {}),
      ...(filters.maxFare ? { maxFareVnd: Number(filters.maxFare) } : {}),
      ...(filters.period === 'morning' || filters.period === 'afternoon' || filters.period === 'evening'
        ? { departurePeriod: filters.period }
        : {}),
    }).then((result) => {
      if (!active) return;
      if (!result.ok) { setApiError(result.message); setApiTrips([]); return; }
      const mappedTrips = result.value.map((trip) => {
        const departure = new Date(trip.departureAt);
        const arrival = new Date(trip.arrivalAt);
        const pickupStop = trip.pickupStops[0];
        const dropoffStop = trip.dropoffStops.at(-1);
        const pickupAddress = pickupStop?.address || pickupStop?.name || trip.origin;
        const dropoffAddress = dropoffStop?.address || dropoffStop?.name || trip.destination;
        const vehicle = vehicleLabel(trip.vehicleType);
        if (trip.vehicleType) apiFilterIds.current.vehicles.set(vehicle, trip.vehicleType);
        if (trip.organizationId && trip.operatorName) apiFilterIds.current.operators.set(trip.operatorName, trip.organizationId);
        return {
          id: trip.id,
          operator: trip.operatorName ?? 'Nhà xe',
          initials: (trip.operatorName ?? 'NX').slice(0, 2).toUpperCase(),
          color: '#2E65E4',
          departure: departure.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }),
          arrival: arrival.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }),
          departureDate: departure.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }),
          origin: trip.origin,
          destination: trip.destination,
          organizationId: trip.organizationId,
          vehicle,
          vehicleTypeCode: trip.vehicleType,
          pickupStopOptions: trip.pickupStops.map((stop) => ({ id: stop.id, name: stop.name })),
          dropoffStopOptions: trip.dropoffStops.map((stop) => ({ id: stop.id, name: stop.name })),
          fare: trip.fareVnd,
          // The search summary count can contain total vehicle capacity. Fill
          // the free-seat count from the seat endpoint for cards as they appear.
          seats: null,
          pickup: pickupAddress.split(',')[0]?.replace(/ mới$/i, '') || trip.origin,
          dropoff: dropoffAddress.split(',')[0] || trip.destination,
        };
      });
      setApiTrips(mappedTrips);
    }).catch((error: unknown) => {
      if (active) { setApiTrips([]); setApiError(error instanceof Error ? error.message : 'Không tải được chuyến xe.'); }
    }).finally(() => { if (active) setApiLoading(false); });
    return () => { active = false; };
  }, [repository, isProductionApi, isFocused, session, selection.origin, selection.destination, selection.departureDate, filters.minFare, filters.maxFare, filters.period, filters.vehicle, filters.operator, filters.pickup, filters.dropoff]);
  const available = isProductionApi ? apiTrips : demoTripsFor(selection);
  const trips = filterTrips(available, filters);
  useEffect(() => {
    resultsListRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [filters, selection.origin, selection.destination, selection.departureDate]);
  return (
    <View style={s.root} testID="screen.FIGMA-31-44">
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="searchSky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#4063E0" />
              <Stop offset="0.23" stopColor="#809CFA" />
              <Stop offset="0.47" stopColor="#E8F0FF" />
              <Stop offset="0.68" stopColor="#FBFCFF" />
              <Stop offset="1" stopColor="white" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#searchSky)" />
        </Svg>
      </View>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={s.content}>
          <View style={s.header}>
            <Image
              source={a.glow}
              style={{
                position: 'absolute',
                width: 344,
                height: 304,
                top: -144,
                alignSelf: 'center',
              }}
              resizeMode="contain"
            />
            <View style={s.routeRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Quay lại"
                onPress={onBack}
                hitSlop={8}
              >
                <SearchIcon source={a.back} width={36} />
              </Pressable>
              <View style={s.route}>
                <View style={s.routeCities}>
                  <Pressable
                    testID="search.origin"
                    accessibilityRole="button"
                    onPress={() => setPicker('origin')}
                    style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}
                  >
                    <Text style={s.white}>{selection.origin || 'Tất cả'}</Text>
                  </Pressable>
                  <View style={{ width: 80, alignItems: 'center' }}>
                    <View style={{ position: 'absolute', top: 8 }}>
                      <SearchIcon source={a.headerLine} width={80} height={2} />
                    </View>
                    <SearchIcon source={a.headerBus} width={26} height={17} />
                  </View>
                  <Pressable
                    testID="search.destination"
                    accessibilityRole="button"
                    onPress={() => setPicker('destination')}
                    style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}
                  >
                    <Text style={s.white}>{selection.destination || 'Tất cả'}</Text>
                  </Pressable>
                </View>
                <Pressable
                  testID="search.date"
                  accessibilityRole="button"
                  onPress={() => setPicker('date')}
                >
                  <Text style={s.count}>
                    {trips.length} chuyến · {selection.departureDate.split('-').reverse().join('/')}
                  </Text>
                </Pressable>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              testID="search.filters"
              onPress={() => setSheet('all')}
              style={s.filterButton}
            >
              <View style={{ gap: 3, alignItems: 'center' }}>
                {[15, 10, 5].map((w) => (
                  <View key={w} style={{ width: w, height: 1.5, backgroundColor: 'white' }} />
                ))}
              </View>
              <Text style={s.filterLabel}>Bộ lọc</Text>
              <SearchIcon source={a.catalogChevron} width={10} height={7} />
            </Pressable>
            <Pressable
              testID="search.vehicle"
              accessibilityRole="button"
              onPress={() => setSheet('vehicle')}
              style={s.catalog}
            >
              <View style={s.catalogText}>
                <Text style={s.label}>DANH MỤC XE</Text>
                <Text style={s.value}>{filters.vehicle || (isProductionApi ? 'Tất cả loại xe' : 'Tất cả 15 loại xe')}</Text>
              </View>
              <SearchIcon source={a.catalogChevron} width={10} height={7} />
            </Pressable>
          </View>
          <FlatList
            ref={resultsListRef}
            testID="search.results.list"
            data={trips}
            keyExtractor={(t) => t.id}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            renderItem={({ item }) => (
              <TripCard
                trip={item}
                originLabel={item.origin || selection.origin}
                destinationLabel={item.destination || selection.destination}
                seatCountUnavailable={!session || !!seatCountUnavailable[item.id]}
                onSelect={onSelectTrip}
              />
            )}
            contentContainerStyle={s.list}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={s.empty}>
                <Text style={s.emptyText}>
                  {isProductionApi
                    ? apiLoading
                      ? 'Đang tìm chuyến xe…'
                      : apiError ?? emptySearchMessage(filters)
                    : available.length
                      ? 'Không có chuyến phù hợp với bộ lọc.'
                      : 'Chưa có dữ liệu chuyến mô phỏng cho tuyến đã chọn.'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setFilters({ ...INITIAL_FILTERS })}
                >
                  <Text style={s.link}>Xóa bộ lọc</Text>
                </Pressable>
              </View>
            }
          />
          <View style={{ paddingHorizontal: 16 }}>
            <CustomerBottomNav
              active="search"
              onNavigate={(tab) =>
                tab === 'home'
                  ? onHome?.()
                  : tab === 'tickets'
                    ? onTickets?.()
                    : tab === 'account'
                      ? onAccount?.()
                      : undefined
              }
            />
          </View>
        </View>
      </SafeAreaView>
      <TripSearchPickers
        field={picker}
        places={catalogue.places}
        value={selection}
        onSelect={setSelection}
        onClose={() => setPicker(null)}
      />
      {sheet && (
        <SearchFilterSheet
          initial={filters}
          initialSection={sheet === 'vehicle' ? 'vehicle' : null}
          availableTrips={isProductionApi ? available : undefined}
          onClose={() => setSheet(null)}
          onApply={(next) => {
            setFilters(next);
            setSheet(null);
          }}
        />
      )}
    </View>
  );
}
