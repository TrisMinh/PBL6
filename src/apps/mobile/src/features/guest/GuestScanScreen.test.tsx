/* eslint-disable @typescript-eslint/no-require-imports */
import React from 'react';
import { AppState } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GuestScanScreen } from './GuestScanScreen';
jest.mock('expo-camera', () => ({
  useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()],
  CameraView: require('react-native').View,
}));
test.each([
  ['TVL-9K2C-7M4Q', 'TVL-9K2C-7M4Q'],
  ['BT1.' + 'a'.repeat(20) + '4e37975c2336.' + 'b'.repeat(64), 'TK4E37975C2336'],
])('camera displays public code and forwards original QR for lookup (%s)', (data, code) => {
  Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' });
  const back = jest.fn();
  const lookup = jest.fn();
  const view = render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, bottom: 0, left: 0, right: 0 },
      }}
    >
      <GuestScanScreen onBack={back} onLookup={lookup} />
    </SafeAreaProvider>,
  );
  expect(view.getByTestId('guest.scan.ticketCode').props.editable).toBe(false);
  expect(view.getByTestId('guest.scan.check').props.accessibilityState.disabled).toBe(true);
  fireEvent(view.getByTestId('guest.scan.camera'), 'barcodeScanned', { data });
  expect(view.getByTestId('guest.scan.ticketCode').props.value).toBe(code);
  fireEvent.press(view.getByTestId('guest.scan.check'));
  expect(lookup).toHaveBeenCalledWith(data);
  expect(view.getByTestId('guest.scan.check').props.accessibilityState.disabled).toBe(false);
  fireEvent.press(view.getByTestId('guest.scan.manual'));
  expect(back).toHaveBeenCalledTimes(1);
});
