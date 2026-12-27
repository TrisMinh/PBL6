import { useEffect, useState } from 'react';
import { useAppDependencies } from '../../app/providers/AppProviders';
import type { Ticket } from '../../domain/types';
export function useGuestLookupForm(scannedCode = ''): {
  ticketCode: string;
  bookingPhone: string;
  message: string | null;
  hasError: boolean;
  isLoading: boolean;
  result: Ticket | null;
  dismissResult: () => void;
  setTicketCode: (value: string) => void;
  setBookingPhone: (value: string) => void;
  submit: () => Promise<void>;
} {
  const { repository } = useAppDependencies();
  const [ticketCode, updateCode] = useState('');
  const [bookingPhone, updatePhone] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<Ticket | null>(null);
  const clear = (): void => {
    setResult(null);
    setMessage(null);
    setHasError(false);
  };
  useEffect(() => {
    if (!scannedCode) return;
    updateCode(scannedCode);
    clear();
  }, [scannedCode]);
  const submit = (): void => {
    if (!ticketCode.trim() || !bookingPhone.trim()) {
      setHasError(true);
      setMessage('Nhập mã vé và số điện thoại hoặc email đã dùng khi đặt vé.');
      return;
    }
    setHasError(false);
    setMessage('Bạn đã nhập đủ thông tin. Kết quả tra cứu sẽ được bổ sung ở bước tiếp theo.');
  };
  const submitApi = async (): Promise<void> => {
    if (isLoading) return;
    if (!ticketCode.trim() || !bookingPhone.trim()) {
      submit();
      return;
    }
    if (repository.kind !== 'http') {
      submit();
      return;
    }
    setIsLoading(true);
    clear();
    try {
      const lookup = await repository.lookupTicket({
        code: ticketCode.trim(),
        phone: bookingPhone.trim(),
      });
      if (!lookup.ok) {
        setHasError(true);
        setMessage(lookup.message);
        return;
      }
      setResult(lookup.value);
    } catch {
      setHasError(true);
      setMessage('Không thể tra cứu vé. Vui lòng thử lại.');
    } finally {
      setIsLoading(false);
    }
  };
  return {
    ticketCode,
    bookingPhone,
    message,
    hasError,
    setTicketCode: (value) => {
      updateCode(value);
      clear();
    },
    setBookingPhone: (value) => {
      updatePhone(value);
      clear();
    },
    submit: submitApi,
    isLoading,
    result,
    dismissResult: () => setResult(null),
  };
}
