import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  TextInput,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  EmailOrPhoneIcon,
  FacebookIcon,
  GoogleIcon,
  PasswordIcon,
  ShowPasswordIcon,
} from '../../shared/assets/icons/AuthIcons';
import { getNativeHarnessHideBars, subscribeNativeHarnessBars } from '../../testing/nativeHarness';
import { useSession } from './useSession';
import { authStyles as styles } from './auth.styles';
import { useAppDependencies } from '../../app/providers/AppProviders';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const BRAND_BLUE_LOGO = require('../../shared/assets/brand-blue-logo.png') as number;

export interface LoginScreenProps {
  onNavigateToRegister?: () => void;
  onNavigateToGuest?: () => void;
  onLoginSuccess?: (role: 'customer' | 'driver') => void;
}

export function LoginScreen({
  onNavigateToRegister,
  onNavigateToGuest,
  onLoginSuccess,
}: LoginScreenProps): React.ReactElement {
  const { login, isLoading } = useSession();
  const { repository } = useAppDependencies();
  const { width, height, fontScale, scale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  // Keep Figma metrics at 390/font1; narrower or enlarged text flows vertically.
  const availableWidth = Math.max(0, width - insets.left - insets.right);
  const formWidth = Math.max(0, Math.min(480, availableWidth - 32) - 48);
  const reflow = formWidth < 310 || fontScale > 1;
  const contentWidth = { width: formWidth };

  const [hideBars, setHideBars] = useState(getNativeHarnessHideBars);
  useEffect(() => {
    const unsubscribe = subscribeNativeHarnessBars(setHideBars);
    setHideBars(getNativeHarnessHideBars());
    return unsubscribe;
  }, []);
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [width, height, fontScale, hideBars]);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [focusedInput, setFocusedInput] = useState<'identifier' | 'password' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryChallengeId, setRecoveryChallengeId] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);

  const handleSubmit = async (): Promise<void> => {
    if (isLoading) return;

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || !password) {
      setErrorMessage('Vui lòng nhập đầy đủ thông tin đăng nhập');
      return;
    }

    setErrorMessage(null);
    setNoticeMessage(null);

    const result = await login(trimmedIdentifier, password, rememberMe);
    if (!result.ok) {
      setErrorMessage(result.message || 'Tài khoản hoặc mật khẩu không chính xác');
    } else {
      onLoginSuccess?.(result.value.role);
    }
  };

  const handleSimulatedSocial = (provider: 'Facebook' | 'Google'): void => {
    setNoticeMessage(`Đăng nhập qua ${provider} đang được mô phỏng trong bản thử nghiệm.`);
  };


  const requestPasswordReset = async (): Promise<void> => {
    if (recoveryBusy || !recoveryEmail.trim()) return;
    setRecoveryBusy(true);
    setRecoveryMessage(null);
    const result = await repository.requestPasswordReset(recoveryEmail.trim());
    setRecoveryBusy(false);
    if (!result.ok) {
      setRecoveryMessage(result.message);
      return;
    }
    setRecoveryChallengeId(result.value.operationId);
    setRecoveryMessage('Mã xác minh đã được gửi tới email nếu tài khoản phù hợp.');
  };

  const submitPasswordReset = async (): Promise<void> => {
    if (recoveryBusy || !recoveryChallengeId || !recoveryCode.trim() || !recoveryPassword) return;
    setRecoveryBusy(true);
    const result = await repository.resetPassword({
      challengeId: recoveryChallengeId,
      code: recoveryCode.trim(),
      newPassword: recoveryPassword,
    });
    setRecoveryBusy(false);
    setRecoveryMessage(result.ok ? 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập.' : result.message);
    if (result.ok) {
      setRecoveryChallengeId('');
      setRecoveryCode('');
      setRecoveryPassword('');
    }
  };

  return (
    <SafeAreaView
      // The Figma frame starts 20px below the screen edge. Applying Android's
      // top inset here shifts the whole login form down compared with that frame.
      edges={hideBars ? [] : ['right', 'bottom', 'left']}
      style={styles.container}
      testID="screen.FIGMA-64-634"
      collapsable={false}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardAvoid}
      >
        <ScrollView
          ref={scrollRef}
          testID={
            __DEV__
              ? `auth.login.profile.w${width}.f${fontScale}.bars${hideBars ? 0 : 1}.top${hideBars ? 0 : insets.top}`
              : undefined
          }
          key={`${width}:${height}:${scale}:${fontScale}:${hideBars}`}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.card} testID="auth.login.form" collapsable={false}>
            <Image
              source={BRAND_BLUE_LOGO}
              style={styles.brandLogo}
              resizeMode="contain"
              testID="auth.login.brandLogo"
              accessibilityRole="image"
              accessibilityLabel="Logo chính thức BLUE"
            />

            <Text
              style={[styles.title, { width: Math.min(310, formWidth) }, reflow && styles.titleReflow]}
              testID="auth.login.title"
            >
              Hành trình đang chờ bạn
            </Text>
            <Text style={[styles.subtitle, contentWidth]} testID="auth.login.subtitle">
              Đăng nhập để tiếp tục chuyến đi
            </Text>

            <View
              style={[styles.socialRow, contentWidth, reflow && styles.socialRowReflow]}
              testID="auth.login.socialRow"
              collapsable={false}
            >
              <Pressable
                style={[styles.socialButton, reflow && styles.socialButtonReflow]}
                testID="auth.login.socialFacebook"
                accessibilityRole="button"
                accessibilityLabel="Đăng nhập bằng Facebook"
                collapsable={false}
                onPress={() => handleSimulatedSocial('Facebook')}
              >
                <View style={styles.socialIconContainer}>
                  <FacebookIcon size={20} />
                </View>
                <Text style={[styles.socialButtonText, reflow && styles.wrappingText]}>
                  Facebook
                </Text>
              </Pressable>

              <Pressable
                style={[styles.socialButton, reflow && styles.socialButtonReflow]}
                testID="auth.login.socialGoogle"
                accessibilityRole="button"
                accessibilityLabel="Đăng nhập bằng Google"
                collapsable={false}
                onPress={() => handleSimulatedSocial('Google')}
              >
                <View style={styles.socialIconContainer}>
                  <GoogleIcon size={20} />
                </View>
                <Text style={[styles.socialButtonText, reflow && styles.wrappingText]}>Google</Text>
              </Pressable>
            </View>

            <View
              style={[
                styles.dividerContainer,
                contentWidth,
                reflow && styles.dividerReflow,
                reflow && { minHeight: Math.ceil(14 * fontScale) },
              ]}
              testID="auth.login.divider"
              collapsable={false}
            >
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>hoặc</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Email or Phone Input Container */}
            <View
              style={[
                styles.inputContainer,
                contentWidth,
                reflow && styles.inputContainerReflow,
                focusedInput === 'identifier' && styles.inputContainerFocused,
                Boolean(errorMessage) && styles.inputContainerError,
              ]}
              testID="auth.login.identifierField"
              collapsable={false}
            >
              <View style={[styles.floatingLabelContainer, reflow && styles.labelReflow]}>
                <Text style={styles.floatingLabelText}>Email hoặc số điện thoại</Text>
              </View>
              <View style={styles.inputRow}>
                <View style={styles.inputIcon}>
                  <EmailOrPhoneIcon size={20} />
                </View>
                <TextInput
                  style={[styles.textInput, reflow && styles.inputReflow]}
                  testID="auth.login.identifierInput"
                  value={identifier}
                  onChangeText={(text) => {
                    setIdentifier(text);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  onFocus={() => setFocusedInput('identifier')}
                  onBlur={() => setFocusedInput(null)}
                  placeholder="nhap@email.com"
                  placeholderTextColor="#8793A3"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  accessibilityLabel="Email hoặc số điện thoại"
                />
              </View>
            </View>

            {/* Password Input Container */}
            <View
              style={[
                styles.inputContainer,
                contentWidth,
                reflow && styles.inputContainerReflow,
                focusedInput === 'password' && styles.inputContainerFocused,
                Boolean(errorMessage) && styles.inputContainerError,
              ]}
              testID="auth.login.passwordField"
              collapsable={false}
            >
              <View style={[styles.floatingLabelContainer, reflow && styles.labelReflow]}>
                <Text style={styles.floatingLabelText}>Mật khẩu</Text>
              </View>
              <View style={styles.inputRow}>
                <View style={styles.inputIcon}>
                  <PasswordIcon size={20} />
                </View>
                <TextInput
                  style={[styles.textInput, reflow && styles.inputReflow]}
                  testID="auth.login.passwordInput"
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  onFocus={() => setFocusedInput('password')}
                  onBlur={() => setFocusedInput(null)}
                  placeholder="••••••••••"
                  placeholderTextColor="#8793A3"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  accessibilityLabel="Mật khẩu"
                />
                <Pressable
                  style={styles.togglePasswordButton}
                  testID="auth.login.togglePassword"
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  collapsable={false}
                  onPress={() => setShowPassword((prev) => !prev)}
                >
                  <ShowPasswordIcon size={20} />
                </Pressable>
              </View>
            </View>

            {/* Remember Me and Forgot Password */}
            <View
              style={[styles.checkboxRow, contentWidth, reflow && styles.optionsReflow]}
              testID="auth.login.optionsRow"
              collapsable={false}
            >
              <Pressable
                style={[styles.rememberGroup, reflow && styles.rememberReflow]}
                testID="auth.login.rememberGroup"
                accessibilityRole="checkbox"
                accessibilityState={{ checked: rememberMe }}
                accessibilityLabel="Ghi nhớ đăng nhập"
                collapsable={false}
                onPress={() => setRememberMe((prev) => !prev)}
              >
                <View
                  style={[styles.checkboxBox, rememberMe && styles.checkboxChecked]}
                  testID="auth.login.rememberCheckbox"
                  collapsable={false}
                >
                  {rememberMe && <Text style={styles.checkboxCheckmark}>✓</Text>}
                </View>
                <Text style={[styles.checkboxLabel, reflow && styles.wrappingText]}>
                  Ghi nhớ đăng nhập
                </Text>
              </Pressable>

              <Pressable
                style={reflow && styles.forgotReflow}
                testID="auth.login.forgotPassword"
                accessibilityRole="button"
                accessibilityLabel="Quên mật khẩu"
                collapsable={false}
                onPress={() => {
                  setRecoveryEmail(identifier.includes('@') ? identifier.trim() : '');
                  setRecoveryChallengeId('');
                  setRecoveryMessage(null);
                  setRecoveryOpen(true);
                }}
              >
                <Text style={styles.forgotPasswordText}>Quên mật khẩu?</Text>
              </Pressable>
            </View>

            {/* Feedback messages */}
            {errorMessage ? (
              <Text style={styles.errorMessage} testID="auth.login.errorMessage">
                {errorMessage}
              </Text>
            ) : null}

            {noticeMessage ? (
              <Text style={styles.statusNotice} testID="auth.login.notice">
                {noticeMessage}
              </Text>
            ) : null}

            {/* Submit CTA Button */}
            <Pressable
              style={[
                styles.submitButton,
                contentWidth,
                reflow && styles.buttonReflow,
                isLoading && styles.submitButtonDisabled,
              ]}
              testID="auth.login.submit"
              accessibilityRole="button"
              accessibilityLabel="Đăng nhập"
              collapsable={false}
              disabled={isLoading}
              onPress={() => void handleSubmit()}
            >
              <Text style={styles.submitButtonText}>
                {isLoading ? 'Đang xử lý...' : 'Đăng nhập'}
              </Text>
            </Pressable>

            {/* Register Link */}
            {onNavigateToRegister && <Pressable
              style={[styles.registerLinkContainer, contentWidth, reflow && styles.registerReflow]}
              testID="auth.login.registerLink"
              accessibilityRole="button"
              accessibilityLabel="Chưa có tài khoản? Đăng ký"
              collapsable={false}
              onPress={onNavigateToRegister}
            >
              <Text style={styles.registerPrompt}>Chưa có tài khoản?</Text>
              <Text style={styles.registerAction}> Đăng ký</Text>
            </Pressable>}
            {/* Continue as Guest Button */}
            {onNavigateToGuest && <Pressable
              style={[styles.guestButton, contentWidth, reflow && styles.buttonReflow]}
              testID="auth.login.guestButton"
              accessibilityRole="button"
              accessibilityLabel="Tiếp tục với tư cách khách"
              collapsable={false}
              onPress={onNavigateToGuest}
            >
              <Text style={[styles.guestButtonText, reflow && styles.centeredWrappingText]}>
                Tiếp tục với tư cách khách
              </Text>
            </Pressable>}
            {/* Terms Footer */}
            <Text
              style={[styles.footerText, contentWidth, reflow && styles.footerReflow]}
              testID="auth.login.termsFooter"
            >
              {`Điều khoản dịch vụ  ·  Chính sách bảo mật`}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <Modal visible={recoveryOpen} transparent animationType="fade" onRequestClose={() => setRecoveryOpen(false)}>
        <View style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 20, gap: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: '#102A4C' }}>Khôi phục mật khẩu</Text>
            <TextInput style={{ borderWidth: 1, borderColor: '#D1E0F2', borderRadius: 10, padding: 12 }} value={recoveryEmail} onChangeText={setRecoveryEmail} keyboardType="email-address" autoCapitalize="none" placeholder="Email tài khoản" editable={!recoveryChallengeId} />
            {!recoveryChallengeId ? (
              <Pressable accessibilityRole="button" disabled={recoveryBusy} onPress={() => void requestPasswordReset()} style={{ backgroundColor: '#286BEB', padding: 13, borderRadius: 10 }}>
                <Text style={{ color: 'white', textAlign: 'center', fontWeight: '700' }}>{recoveryBusy ? 'Đang gửi…' : 'Gửi mã xác minh'}</Text>
              </Pressable>
            ) : (
              <>
                <TextInput style={{ borderWidth: 1, borderColor: '#D1E0F2', borderRadius: 10, padding: 12 }} value={recoveryCode} onChangeText={setRecoveryCode} keyboardType="number-pad" placeholder="Mã xác minh" />
                <TextInput style={{ borderWidth: 1, borderColor: '#D1E0F2', borderRadius: 10, padding: 12 }} value={recoveryPassword} onChangeText={setRecoveryPassword} secureTextEntry placeholder="Mật khẩu mới" />
                <Pressable accessibilityRole="button" disabled={recoveryBusy} onPress={() => void submitPasswordReset()} style={{ backgroundColor: '#286BEB', padding: 13, borderRadius: 10 }}>
                  <Text style={{ color: 'white', textAlign: 'center', fontWeight: '700' }}>{recoveryBusy ? 'Đang cập nhật…' : 'Đặt lại mật khẩu'}</Text>
                </Pressable>
              </>
            )}
            {recoveryMessage ? <Text accessibilityRole="alert" style={{ color: '#475C78' }}>{recoveryMessage}</Text> : null}
            <Pressable accessibilityRole="button" onPress={() => setRecoveryOpen(false)}><Text style={{ textAlign: 'center', color: '#286BEB' }}>Đóng</Text></Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default LoginScreen;
