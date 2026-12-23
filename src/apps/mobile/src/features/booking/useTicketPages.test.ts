import { act, renderHook, waitFor } from '@testing-library/react-native';
import { createProductionApiRepository } from '../../repositories/api/createProductionApiRepository';
import { useTicketPages } from './useTicketPages';

const session = {
  accountId: 'customer', sessionId: 'session', role: 'customer' as const,
  accessToken: 'token', expiresAt: Date.now() + 60000,
};
const base = 'http://localhost/api/v1';
const original = global.fetch;
afterEach(() => { global.fetch = original; });
const response = (data: unknown): {ok:boolean;json:()=>Promise<unknown>} => ({ ok: true, json: async () => data });
const page = (start: number, count: number): ReturnType<typeof response> => response({
  totalElements: 18, totalPages: 2, upcomingCount: 3, pastCount: 15,
  items: Array.from({ length: count }, (_, i) => ({
    id: String(start + i), tripId: 'trip', seatCode: 'A' + i, status: 'ISSUED',
  })),
});
const trips = response([{ id: 'trip', status: 'SCHEDULED', fare: { amount: 250000 } }]);

test('fetches 10 first, deduplicates concurrent requests and stops after the last page', async () => {
  const request = jest.fn().mockResolvedValueOnce(page(0, 10)).mockResolvedValueOnce(trips)
    .mockResolvedValueOnce(page(10, 8));
  global.fetch = request;
  const repo = createProductionApiRepository(base);
  const { result } = renderHook(() => useTicketPages(repo, session, true, 'all'));
  await waitFor(() => expect(result.current.tickets).toHaveLength(10));
  expect(result.current.counts).toEqual({ all: 18, upcoming: 3, past: 15 });
  expect(request.mock.calls.map(([url]) => url)).toEqual([
    base + '/tickets?page=0&size=10&scope=all', base + '/trips/details?ids=trip',
  ]);
  await act(async () => { await Promise.all([result.current.load(), result.current.load()]); });
  expect(result.current.tickets).toHaveLength(18);
  expect(result.current.hasMore).toBe(false);
  await act(async () => { await result.current.load(); });
  expect(request).toHaveBeenCalledTimes(3);
  expect(request.mock.calls[2][0]).toBe(base + '/tickets?page=1&size=10&scope=all');
});

test('keeps loaded rows on network error and retries the same page', async () => {
  const request = jest.fn().mockResolvedValueOnce(page(0, 10)).mockResolvedValueOnce(trips)
    .mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(page(10, 8));
  global.fetch = request;
  const repo = createProductionApiRepository(base);
  const { result } = renderHook(() => useTicketPages(repo, session, true, 'past'));
  await waitFor(() => expect(result.current.tickets).toHaveLength(10));
  await act(async () => { await result.current.load(); });
  expect(result.current.error).toBe('offline');
  expect(result.current.tickets).toHaveLength(10);
  await act(async () => { await result.current.load(); });
  expect(result.current.error).toBeNull();
  expect(request.mock.calls[3][0]).toBe(base + '/tickets?page=1&size=10&scope=past');
});
