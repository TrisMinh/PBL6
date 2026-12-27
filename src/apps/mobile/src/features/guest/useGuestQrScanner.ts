import { useRef, useState } from 'react';
import { MAX_QR_PAYLOAD_LENGTH, parseTicketQr } from '../../shared/native/cameraGateway';

// Booking issues TK + the last 12 hex digits of the ticket ID. Keep the
// original signed payload for lookup; this code is only for display.
export function scannedPublicCode(token: string): string | undefined {
  const match = /^BT1\.([a-fA-F0-9]{32})\.[a-fA-F0-9]{64}$/.exec(token);
  return match?.[1] ? 'TK' + match[1].slice(-12).toUpperCase() : undefined;
}

export function useGuestQrScanner(): {
  ticketCode: string;
  error: string | null;
  onBarcode: (data: string) => void;
  scanAgain: () => void;
} {
  const [ticketCode, setTicketCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const locked = useRef(false);
  const onBarcode = (data: string): void => {
    if (locked.current) return;
    if (!data || data.length > MAX_QR_PAYLOAD_LENGTH) {
      setError('Mã QR không hợp lệ. Vui lòng thử lại.');
      return;
    }
    const token = data.trim();
    if (scannedPublicCode(token)) {
      locked.current = true;
      setTicketCode(token);
      setError(null);
      return;
    }
    const parsed = parseTicketQr(data);
    const code = parsed.ok ? parsed.value.ticketCode : data.trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9-]{2,63}$/.test(code)) {
      setError('Đây không phải mã QR vé hợp lệ.');
      return;
    }
    locked.current = true;
    setTicketCode(code);
    setError(null);
  };
  const scanAgain = (): void => {
    locked.current = false;
    setTicketCode('');
    setError(null);
  };
  return { ticketCode, error, onBarcode, scanAgain };
}
