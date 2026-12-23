import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, TextInput, Switch } from 'react-native';
import type { AccountController } from './useAccount';
import { accountStyles as s } from './account.styles';
export function AccountProfileForm({
  account,
}: {
  account: AccountController;
}): React.ReactElement {
  const [name, setName] = useState('');
  const saved = account.profile?.preferences;
  const [draft, setDraft] = useState(saved);
  useEffect(() => setDraft(saved), [saved]);
  const dirty = saved && draft && Object.entries(draft).some(([key, value]) =>
    saved[key as keyof typeof saved] !== value);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [birth, setBirth] = useState('');
  const driver = account.session?.role === 'driver';
  useEffect(() => {
    setName(account.profile?.fullName ?? '');
    setEmail(account.profile?.email ?? '');
    setPhone(account.profile?.phone ?? '');
    setBirth(account.profile?.dateOfBirth ?? '');
  }, [account.profile?.fullName, account.profile?.phone, account.profile?.email, account.profile?.dateOfBirth]);
  const d = birth ? new Date(birth + 'T00:00:00Z') : null;
  const today = new Date();
  let age = d && Number.isFinite(d.getTime()) ? today.getFullYear() - d.getUTCFullYear() : null;
  if (
    age !== null &&
    d &&
    (today.getMonth() < d.getUTCMonth() ||
      (today.getMonth() === d.getUTCMonth() && today.getDate() < d.getUTCDate()))
  )
    age--;
  return (
    <View style={s.card}>
      <Text style={s.section}>Thông tin cá nhân</Text>
      {account.live && !driver ? (
        <View style={s.field}>
          <Text style={s.floatingLabel}>Họ và tên</Text>
          <TextInput testID="account.profile.fullName" accessibilityLabel="Họ và tên"
            style={s.input} value={name} onChangeText={setName} maxLength={100} editable={!account.busy} />
        </View>
      ) : <View style={s.info}>
        <Text style={s.label}>Họ và tên</Text>
        <Text style={s.value}>{account.profile?.fullName}</Text>
      </View>}
      {(
        [
          { key: 'email', label: 'Email', value: email, set: setEmail, editable: !account.live },
          { key: 'phone', label: 'Số điện thoại', value: phone, set: setPhone, editable: !driver },
          {
            key: 'birth',
            label: 'Ngày sinh (YYYY-MM-DD)',
            value: birth,
            set: setBirth,
            editable: !driver,
          },
        ] as const
      ).filter((field) => !account.live || field.key !== 'birth').map((field) => (
        <View key={field.key} style={s.field}>
          <Text style={s.floatingLabel}>{field.label}</Text>
          <TextInput
            testID={'account.profile.' + field.key}
            accessibilityLabel={field.label}
            value={field.value}
            onChangeText={field.set}
            editable={field.editable && !account.busy}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType={
              field.key === 'email'
                ? 'email-address'
                : field.key === 'phone'
                  ? 'phone-pad'
                  : 'default'
            }
            placeholder={field.editable ? 'Chưa cung cấp' : 'Chưa cung cấp · chỉ xem'}
            style={[s.input, !field.editable && { color: '#7487A3' }]}
          />
        </View>
      ))}
      {!account.live && <>
      <View style={s.info}>
        <Text style={s.label}>Tuổi</Text>
        <Text testID="account.profile.age" style={s.value}>
          {age !== null && age >= 0 ? age + ' tuổi' : 'Chưa cung cấp'}
        </Text>
      </View>
      <Text style={s.hint}>
        {driver
          ? 'Số điện thoại và ngày sinh do nhà xe quản lý. Tuổi tự tính từ ngày sinh.'
          : 'Tuổi tự cập nhật theo ngày sinh của bạn.'}
      </Text>
      </>}
      {!(driver && account.live) && <Pressable
        testID="account.profile.save"
        accessibilityRole="button"
        disabled={account.busy}
        style={[s.button, account.busy && s.disabled]}
        onPress={() =>
          void account.updateProfile(account.live ? {
            fullName: name.trim(), phone: phone.replace(/[\s.-]/g, '').replace(/^0/, '+84'),
          } : driver ? { email } : { email, phone, dateOfBirth: birth })
        }
      >
        <Text style={s.buttonText}>Lưu thông tin</Text>
      </Pressable>}
      {saved && draft && !driver && <>
        <Text style={s.section}>Tùy chọn tài khoản</Text>
        <View style={s.field}>
          <Text style={s.floatingLabel}>Tỉnh, thành phố</Text>
          <TextInput accessibilityLabel="Tỉnh, thành phố" style={s.input} value={draft.province}
            maxLength={100} editable={!account.busy} onChangeText={(province) => setDraft({ ...draft, province })} />
        </View>
        {([['journey', 'Thông báo hành trình'], ['reminder', 'Nhắc giờ khởi hành'], ['offers', 'Ưu đãi']] as const)
          .map(([key, label]) => (
            <View key={key} style={[s.info, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
              <Text style={s.label}>{label}</Text>
              <Switch accessibilityLabel={label} disabled={account.busy} value={draft[key]}
                onValueChange={(value) => setDraft({ ...draft, [key]: value })} />
            </View>
          ))}
        <Pressable accessibilityRole="button" style={[s.button, (account.busy || !dirty) && s.disabled]} disabled={account.busy || !dirty}
          onPress={() => {
            const changes = Object.fromEntries(Object.entries(draft).filter(([key, value]) =>
              saved[key as keyof typeof saved] !== value));
            if (Object.keys(changes).length) void account.savePreferences(changes);
          }}>
          <Text style={s.buttonText}>Lưu tùy chọn</Text>
        </Pressable>
      </>}
    </View>
  );
}
