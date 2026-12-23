import { useState } from 'react';
import { useSession } from './useSession';
import { useAppDependencies } from '../../app/providers/AppProviders';

export type RegisterValues = {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
};
export function useRegisterForm(): {
  values: RegisterValues;
  acceptedTerms: boolean;
  isLoading: boolean;
  error: string | null;
  success: boolean;
  challengeId: string | null;
  verificationCode: string;
  setVerificationCode: (value: string) => void;
  submitVerification: () => Promise<void>;
  resendVerification: () => Promise<void>;
  resendMessage: string | null;
  isResending: boolean;
  update: (field: keyof RegisterValues, value: string) => void;
  toggleTerms: () => void;
  submit: () => Promise<void>;
} {
  const { requestRegistration, verifyRegistration, isLoading } = useSession();
  const { repository } = useAppDependencies();
  const [values, setValues] = useState<RegisterValues>({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const update = (field: keyof RegisterValues, value: string): void => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setError(null);
    setSuccess(false);
  };
  const toggleTerms = (): void => {
    setAcceptedTerms((previous) => !previous);
    setError(null);
  };
  const submit = async (): Promise<void> => {
    if (isLoading || success) return;
    if (
      !values.fullName.trim() ||
      !values.phone.trim() ||
      !values.email.trim() ||
      !values.password ||
      !values.confirmPassword
    ) {
      setError('Vui lòng nhập đầy đủ thông tin');
      return;
    }
    if (!/^(0|\+84)[1-9]\d{8}$/.test(values.phone.replace(/[\s.-]/g, ''))) {
      setError('Số điện thoại không hợp lệ');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      setError('Email không hợp lệ');
      return;
    }
    if (values.password.length < 10) {
      setError('Mật khẩu cần ít nhất 10 ký tự');
      return;
    }
    if (values.password !== values.confirmPassword) {
      setError('Mật khẩu xác nhận không khớp');
      return;
    }
    if (!acceptedTerms) {
      setError('Vui lòng đồng ý Điều khoản và Chính sách bảo mật');
      return;
    }
    setError(null);
    try {
      const result = await requestRegistration({
        fullName: values.fullName.trim(),
        phone: values.phone.replace(/[\s.-]/g, '').startsWith('+84')
          ? `+84${values.phone.replace(/\D/g, '').slice(2)}`
          : `+84${values.phone.replace(/[\s.-]/g, '').replace(/^0/, '')}`,
        email: values.email.trim(),
        password: values.password,
      });
      if (!result.ok) {
        setError(result.message || 'Không thể tạo tài khoản. Vui lòng thử lại');
        return;
      }
      if ('challengeId' in result.value) {
        setChallengeId(result.value.challengeId);
        return;
      }
      setSuccess(true);
    } catch {
      setError('Không thể tạo tài khoản. Vui lòng thử lại');
    }
  };
  const submitVerification = async (): Promise<void> => {
    if (!challengeId || isLoading || !verificationCode.trim()) return;
    setError(null);
    const result = await verifyRegistration(challengeId, verificationCode.trim());
    if (!result.ok) {
      setError(result.message || 'Không xác minh được tài khoản. Vui lòng kiểm tra mã.');
      return;
    }
    setSuccess(true);
  };
  const resendVerification = async (): Promise<void> => {
    if (!challengeId || isLoading || isResending || repository.kind !== 'http') return;
    setIsResending(true);
    const result = await repository.resendVerification(values.email.trim());
    setIsResending(false);
    if (!result.ok) {
      setResendMessage(result.message);
      return;
    }
    setChallengeId(result.value.operationId);
    setVerificationCode('');
    setResendMessage('Mã xác minh mới đã được gửi qua email.');
  };
  return {
    values, acceptedTerms, isLoading, error, success, challengeId, verificationCode,
    resendMessage, isResending, update, toggleTerms, submit, setVerificationCode, submitVerification, resendVerification,
  };
}
