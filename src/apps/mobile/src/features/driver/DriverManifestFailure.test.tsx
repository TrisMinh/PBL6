import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { DriverTripDetailScreen } from './DriverTripDetailScreen';

jest.mock('react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const mockSession = { role: 'driver', accountId: 'test', expiresAt: Date.now() + 600000 };
const mockRepository = {
  kind: 'http',
  validateSession: async () => ({ ok: true, value: mockSession }),
  getAssignedTrip: async () => ({ ok: true, value: {
    id: 't', origin: 'Đà Nẵng', destination: 'Huế', departureAt: '2027-03-26T08:25:00+07:00',
    arrivalAt: '2027-03-26T11:10:00+07:00', pickupStops: [], dropoffStops: [],
    plateNumber: 'QA', status: 'scheduled', version: 1,
  } }),
  getManifest: jest.fn().mockResolvedValue({ ok: false, code: 'forbidden' }),
};
jest.mock('../auth/useSession', () => ({ useSession: () => ({ session: mockSession }) }));
jest.mock('../../app/providers/AppProviders', () => ({
  useAppDependencies: () => ({ repository: mockRepository }),
}));

test('keeps the assigned trip visible while manifest is forbidden and retries on tap', async () => {
  const screen = render(<DriverTripDetailScreen tripId="t" onClose={jest.fn()} onNavigate={jest.fn()} />);
  const retry = await screen.findByTestId('driver.detail.retryManifest');
  expect(screen.getByText('Đà Nẵng')).toBeTruthy();
  expect(screen.queryByText('0 / 0 khách')).toBeNull();
  expect(screen.queryByTestId('driver.detail.passengers')).toBeNull();
  mockRepository.getManifest.mockResolvedValue({ ok: true, value: [] });
  fireEvent.press(retry);
  expect(await screen.findByTestId('driver.detail.passengers')).toBeTruthy();
  expect(screen.getByText('0 / 0 khách')).toBeTruthy();
  expect(screen.queryByTestId('driver.detail.retryManifest')).toBeNull();
});
