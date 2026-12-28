import { useLiveRoutes } from '../../shared/components/useLiveRoutes';
import {
  TripSearchPickers,
  initialSelection as getInitialSelection,
  type TripSelection,
} from '../../shared/components/TripSearchPickers';
/* eslint-disable @typescript-eslint/no-require-imports */
import { CustomerBottomNav } from '../../shared/components/CustomerBottomNav';
import { useIsFocused } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop, SvgXml } from 'react-native-svg';
import { useLocalWeather } from './useLocalWeather';
import { homeStyles as styles } from './home.styles';
import { useAppDependencies } from '../../app/providers/AppProviders';
import { useSession } from '../auth/useSession';
import type { NotificationItem } from '../../domain/types';
const assets = {
  logo: require('../../shared/assets/home/logo.png') as number,
  glow: require('../../shared/assets/home/glow.png') as number,
  bus: require('../../shared/assets/home/bus.png') as number,
  daLat: require('../../shared/assets/home/da-lat.png') as number,
  saPa: require('../../shared/assets/home/sa-pa.png') as number,
  hue: require('../../shared/assets/home/hue.png') as number,
  bell: require('../../shared/assets/home/bell.svg') as string,
  badge: require('../../shared/assets/home/badge.svg') as string,
  origin: require('../../shared/assets/home/origin.svg') as string,
  destination: require('../../shared/assets/home/destination.svg') as string,
  date: require('../../shared/assets/home/date.svg') as string,
  swap: require('../../shared/assets/home/swap.svg') as string,
  calendar: require('../../shared/assets/home/calendar.svg') as string,
  home: require('../../shared/assets/home/home.svg') as string,
  search: require('../../shared/assets/home/search.svg') as string,
  journey: require('../../shared/assets/home/journey.svg') as string,
  ticket: require('../../shared/assets/home/ticket.svg') as string,
  account: require('../../shared/assets/home/account.svg') as string,
};
function Icon({ source, size = 20 }: { source: string; size?: number }): React.ReactElement {
  return <SvgXml xml={source} width={size} height={size} />;
}
const recommendations = [
  {
    id: 'da-lat',
    origin: 'TP.HCM', destination: 'Lâm Đồng',
    price: '280.000đ',
    image: assets.daLat,
  },
  { id: 'sa-pa', origin: 'Hà Nội', destination: 'Sa Pa', price: '320.000đ', image: assets.saPa },
  { id: 'hue', origin: 'Đà Nẵng', destination: 'Huế', price: '150.000đ', image: assets.hue },
];
export function CustomerHomeScreen({
  onSearch,
  onTickets,
  onAccount,
}: {
  onSearch?: (selection?: TripSelection) => void;
  onTickets?: () => void;
  onAccount?: () => void;
}): React.ReactElement {
  const { width, fontScale } = useWindowDimensions();
  const { weather, refresh: refreshWeather } = useLocalWeather();
  const { repository } = useAppDependencies();
  const { session } = useSession();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [selection, setSelection] = useState(() => getInitialSelection(repository.kind === 'http'));
  const [picker, setPicker] = useState<'origin' | 'destination' | 'date' | null>(null);
  const catalogue = useLiveRoutes(repository, selection.origin, picker === 'destination');
  const live = repository.kind === 'http';
  const focused = useIsFocused();
  const [avatar, setAvatar] = useState<string>();
  const [profileName, setProfileName] = useState('');
  useEffect(() => {
    if (!live || !focused || !session) return;
    let active = true;
    void repository.getAccountProfile(session).then((result) => {
      if (!active) return;
      setProfileName(result.ok ? result.value.fullName.trim() : '');
      setAvatar(result.ok ? result.value.avatarUri : undefined);
    });
    return () => { active = false; };
  }, [live, focused, session, repository]);
  const name = live ? profileName || 'bạn' : 'Minh Anh';
  const initials = name.split(/\s+/).slice(-2).map((part) => part[0]).join('').toUpperCase();
  const suggestions = live
    ? catalogue.routes.slice().sort((a, b) => b.tripCount - a.tripCount).slice(0, 12).map((route, i) => ({
        ...route,
        id: route.origin + '-' + route.destination,
        image: recommendations[i % recommendations.length]!.image,
        price: route.tripCount + ' chuyến sắp tới',
      }))
    : recommendations;
  const origin = selection.origin,
    destination = selection.destination;
  const featuredDate = new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(`${selection.departureDate}T12:00:00`));
  const openSearch = (): void => onSearch?.(selection);
  const [cursor, setCursor] = useState<string | null>(null);
  useEffect(() => {
    setNotifications([]);
    setCursor(null);
    setNotificationsOpen(false);
    setProfileName('');
    setAvatar(undefined);
  }, [session?.accountId]);
  useEffect(() => {
    if (!live || !focused || !session) return;
    let active = true;
    setNotificationsLoading(true);
    void repository.listNotifications(session).then((result) => {
      if (!active) return;
      setNotificationsLoading(false);
      if (!result.ok) return setNotificationsError(result.message);
      setNotificationsError(null);
      setNotifications(result.value.items);
      setCursor(result.value.nextCursor ?? null);
    });
    return () => { active = false; };
  }, [live, focused, session, repository, notificationsOpen]);
  const openNotifications = (): void => {
    if (!live || !session) setNotificationsError('Đăng nhập để xem thông báo.');
    setNotificationsOpen(true);
  };
  const loadOlder = async (): Promise<void> => {
    if (!session || !cursor || notificationsLoading) return;
    setNotificationsLoading(true);
    const result = await repository.listNotifications(session, { cursor });
    setNotificationsLoading(false);
    if (!result.ok) return setNotificationsError(result.message);
    setNotificationsError(null);
    setNotifications((items) => [...new Map([...items, ...result.value.items].map((item) => [item.id, item])).values()]);
    setCursor(result.value.nextCursor ?? null);
  };
  const readNotification = async (item: NotificationItem): Promise<void> => {
    if (!session || item.read) return;
    const result = await repository.markNotificationRead(session, item.id);
    if (!result.ok) {
      setNotificationsError(result.message);
      return;
    }
    setNotifications((items) => items.map((current) => current.id === item.id ? { ...current, read: true } : current));
  };
  const [filter, setFilter] = useState('Tất cả');
  return (
    <View style={styles.root} testID="screen.FIGMA-31-2">
      <View pointerEvents="none" style={styles.skyBackground}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="homeSky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#63C2F5" />
              <Stop offset="1" stopColor="#F5FAFF" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#homeSky)" />
        </Svg>
        <View style={{ position: 'absolute', top: -19, left: width / 2 - 195 }}>
          <Image source={assets.glow} style={{ width: 390, height: 300 }} resizeMode="contain" />
        </View>
      </View>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          style={{ flex: 1, minHeight: 0 }}
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.content}>
            <View style={styles.top}>
              <Image
                source={assets.logo}
                style={styles.logo}
                resizeMode="contain"
                accessibilityLabel="Logo chính thức BLUE"
              />
              <Pressable
                style={styles.square}
                accessibilityRole="button"
                testID="home.account"
                accessibilityLabel={'Tài khoản ' + name}
                onPress={() => onAccount?.()}
              >
                {avatar ? <Image source={{ uri: avatar }} style={{ width: 40, height: 40, borderRadius: 12 }} />
                  : <Text style={styles.initials}>{initials}</Text>}
              </Pressable>
              <Pressable style={styles.square} accessibilityRole="button" testID="home.notifications" accessibilityLabel="Thông báo" onPress={() => void openNotifications()}>
                <Icon source={assets.bell} size={20} />
                {notifications.some((item) => !item.read) ? <View style={styles.badge} /> : null}
              </Pressable>
            </View>
            <View style={styles.greetingRow}>
              <View>
                <Text style={styles.greeting} numberOfLines={1} adjustsFontSizeToFit>Chào {name}</Text>
                <Text style={styles.intro}>Hôm nay bạn muốn đi đâu?</Text>
              </View>
              <Pressable
                style={styles.weather}
                accessibilityRole="button"
                accessibilityLabel="Cập nhật thời tiết theo vị trí"
                onPress={refreshWeather}
              >
                <Text style={{ color: '#FF941F', fontSize: 13 }}>
                  {weather ? (weather.description === 'Trời đẹp' ? '☀' : '☁') : '—'}
                </Text>
                <Text style={styles.weatherText}>
                  {weather ? `${weather.temperature}°C` : '--°C'}
                </Text>
                <Text style={styles.weatherNote}>· {weather?.description ?? '---'}</Text>
              </Pressable>
            </View>
            <View style={[styles.quick, (width < 360 || fontScale > 1.3) && styles.quickReflow]}>
              <View style={styles.routeFields} testID="home.routeFields" collapsable={false}>
                {[
                  { label: 'Điểm đi', value: origin, icon: assets.origin },
                  { label: 'Điểm đến', value: destination, icon: assets.destination },
                ].map((field) => (
                  <Pressable
                    key={field.label}
                    testID={
                      field.label === 'Điểm đi' ? 'home.originField' : 'home.destinationField'
                    }
                    collapsable={false}
                    style={styles.field}
                    accessibilityRole="button"
                    onPress={() => setPicker(field.label === 'Điểm đi' ? 'origin' : 'destination')}
                  >
                    <Icon source={field.icon} />
                    <View style={styles.fieldText}>
                      <Text style={styles.label}>{field.label}</Text>
                      <Text style={styles.value}>{field.value || 'Tất cả'}</Text>
                    </View>
                  </Pressable>
                ))}
                <Pressable
                  style={styles.swap}
                  accessibilityRole="button"
                  accessibilityLabel="Đổi điểm đi và điểm đến"
                  testID="home.swap"
                  onPress={() => {
                    setSelection({ ...selection, origin: destination, destination: origin });
                  }}
                >
                  <Icon source={assets.swap} size={16} />
                </Pressable>
              </View>
              <Pressable
                style={styles.date}
                accessibilityRole="button"
                testID="home.dateField"
                onPress={() => setPicker('date')}
              >
                <Icon source={assets.date} />
                <Text style={styles.label}>Ngày đi</Text>
                <Text style={styles.dateValue}>
                  {selection.departureDate.slice(8) + '.' + selection.departureDate.slice(5, 7)}
                </Text>
              </Pressable>
            </View>
            <Pressable
              style={styles.upcoming}
              accessibilityRole="button"
              onPress={openSearch}
            >
              <Image source={assets.bus} style={styles.bus} resizeMode="cover" />
              <View style={StyleSheet.absoluteFill}>
                <Svg width="100%" height="100%">
                  <Defs>
                    <LinearGradient id="busBlend" x1="0" y1="0" x2="1" y2="0">
                      <Stop offset="0" stopColor="#123CA3" />
                      <Stop offset="0.45" stopColor="#123CA3" stopOpacity={0.97} />
                      <Stop offset="0.8" stopColor="#123CA3" stopOpacity={0.2} />
                      <Stop offset="1" stopColor="#123CA3" stopOpacity={0} />
                    </LinearGradient>
                  </Defs>
                  <Rect width="100%" height="100%" fill="url(#busBlend)" />
                </Svg>
              </View>
              <View style={styles.tripContent}>
                <View style={styles.tripTop}>
                  <View style={styles.tripLogo}>
                    <Image source={assets.logo} style={styles.tripLogoImage} resizeMode="contain" />
                  </View>
                  <Text style={styles.operator}>{live ? 'Tìm chuyến' : 'BLUE Express'}</Text>
                  <Text style={styles.recommend}>ĐỀ XUẤT</Text>
                </View>
                <Text style={styles.tripTitle}>{origin || 'Tất cả'} → {destination || 'Tất cả'}</Text>
                <Text style={styles.tripInfo}>{featuredDate}</Text>
                <Text style={styles.tripInfo}>Tìm chuyến và đặt chỗ →</Text>
              </View>
            </Pressable>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Gợi ý hành trình</Text>
              <Pressable accessibilityRole="button" testID="home.allTrips" hitSlop={10} onPress={() => {
                const all = { ...selection, origin: '', destination: '' };
                setSelection(all);
                onSearch?.(all);
              }}>
                <Text style={styles.link}>Tìm tất cả chuyến</Text>
              </Pressable>
            </View>
            {live && catalogue.error && <Text>{catalogue.error}</Text>}
            {!live && <ScrollView
              horizontal
              contentContainerStyle={styles.filters}
              showsHorizontalScrollIndicator={false}
            >
              {['Tất cả', 'Cuối tuần', 'Cảnh đẹp'].map((item) => (
                <Pressable
                  key={item}
                  style={[styles.filter, filter === item && styles.filterActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filter === item }}
                  onPress={() => setFilter(item)}
                >
                  <Text style={[styles.filterText, filter === item && styles.filterActiveText]}>
                    {item}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>}
            <ScrollView
              horizontal
              contentContainerStyle={styles.carousel}
              showsHorizontalScrollIndicator={false}
            >
              {suggestions.map((item) => (
                <Pressable
                  key={item.id}
                  style={styles.destinationCard}
                  accessibilityRole="button"
                  onPress={() => onSearch?.({ ...selection, origin: item.origin, destination: item.destination })}
                >
                  <Image source={item.image} style={styles.destinationImage} resizeMode="cover" />
                  <Text style={styles.destinationTitle}>{item.origin} → {item.destination}</Text>
                  <View style={styles.priceRow}>
                    <Icon source={assets.calendar} size={14} />
                    <Text style={styles.price}>
                      {live ? item.price : selection.departureDate.slice(8) + '/' + selection.departureDate.slice(5, 7) + ' · từ ' + item.price}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </ScrollView>
        <View style={{ paddingHorizontal: 20 }}>
          <CustomerBottomNav
            active="home"
            onNavigate={(tab) =>
              tab === 'search'
                ? openSearch()
                : tab === 'tickets'
                  ? onTickets?.()
                  : tab === 'account'
                    ? onAccount?.()
                    : undefined
            }
          />
        </View>
      </SafeAreaView>
      <Modal visible={notificationsOpen} transparent animationType="slide" onRequestClose={() => setNotificationsOpen(false)}>
        <View style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'flex-end' }}>
          <View style={{ maxHeight: '75%', backgroundColor: 'white', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 20, fontWeight: '700', color: '#102A4C' }}>Thông báo</Text>
              <Pressable accessibilityRole="button" onPress={() => setNotificationsOpen(false)}><Text style={{ color: '#286BEB' }}>Đóng</Text></Pressable>
            </View>
            {notificationsLoading ? <Text>Đang tải thông báo…</Text> : null}
            {notificationsError ? <Text accessibilityRole="alert">{notificationsError}</Text> : null}
            <ScrollView>
              {notifications.map((item) => (
                <Pressable key={item.id} accessibilityRole="button" onPress={() => void readNotification(item)} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: '#E6EDF5', opacity: item.read ? 0.65 : 1 }}>
                  <Text style={{ fontWeight: item.read ? '400' : '700', color: '#102A4C' }}>{item.title}</Text>
                  <Text style={{ color: '#475C78', marginTop: 4 }}>{item.body}</Text>
                  <Text style={{ color: '#8492A6', fontSize: 12, marginTop: 4 }}>{new Date(item.createdAt).toLocaleString('vi-VN')}</Text>
                </Pressable>
              ))}
              {cursor && !notificationsLoading && (
                <Pressable accessibilityRole="button" onPress={() => void loadOlder()} style={{ paddingVertical: 14 }}>
                  <Text style={styles.link}>Xem thông báo trước</Text>
                </Pressable>
              )}
              {!notificationsLoading && !notificationsError && notifications.length === 0 ? <Text>Bạn chưa có thông báo.</Text> : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
      <TripSearchPickers
        field={picker}
        places={catalogue.places}
        value={selection}
        onSelect={setSelection}
        onClose={() => setPicker(null)}
      />
    </View>
  );
}
