import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session, Ticket, Trip } from '../../domain/types';
import type { TicketScope, TravelRepository } from '../../repositories/contracts/TravelRepository';

const emptyCounts = { all: 0, past: 0, upcoming: 0 };
export function useTicketPages(repository: TravelRepository, session: Session | null, focused: boolean, scope: TicketScope): {
  tickets: Ticket[]; trips: Record<string, Trip>; counts: typeof emptyCounts;
  loading: boolean; error: string | null; load: () => Promise<void>; reset: () => void; hasMore: boolean;
} {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [trips, setTrips] = useState<Record<string, Trip>>({});
  const [counts, setCounts] = useState(emptyCounts);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const generation = useRef(0);
  const next = useRef(0);
  const pending = useRef(false);
  const cache = useRef(new Map<string, Trip>());

  const load = useCallback(async () => {
    if (!focused || !session || session.role !== 'customer' || repository.kind !== 'http' || pending.current) return;
    const request = generation.current;
    const page = next.current;
    if (page < 0) return;
    pending.current = true;
    setLoading(true);
    setError(null);
    try {
      if (!repository.getTicketPage || !repository.getTripsByIds) throw new Error('Không tải được danh sách vé.');
      const response = await repository.getTicketPage(session, scope, page);
      if (request !== generation.current) return;
      if (!response.ok) throw new Error(response.message);
      const { items, upcomingCount, pastCount, totalPages } = response.value;
      if (!Number.isInteger(upcomingCount) || !Number.isInteger(pastCount)) {
        throw new Error('Máy chủ chưa hỗ trợ phân trang vé. Vui lòng thử lại.');
      }
      const missing = [...new Set(items.map((ticket) => ticket.tripId))].filter((id) => !cache.current.has(id));
      if (missing.length) {
        const details = await repository.getTripsByIds(missing);
        if (request !== generation.current) return;
        if (!details.ok) throw new Error(details.message);
        for (const trip of details.value) cache.current.set(trip.id, trip);
        setTrips(Object.fromEntries(cache.current));
      }
      setCounts({ all: upcomingCount + pastCount, upcoming: upcomingCount, past: pastCount });
      setTickets((previous) => [...new Map([...previous, ...items].map((ticket) => [ticket.id, ticket])).values()]);
      const more = items.length > 0 && page + 1 < totalPages;
      next.current = more ? page + 1 : -1;
      setHasMore(more);
    } catch (e) {
      if (request === generation.current) setError(e instanceof Error ? e.message : 'Không tải được vé.');
    } finally {
      if (request === generation.current) {
        pending.current = false;
        setLoading(false);
      }
    }
  }, [repository, session, focused, scope]);

  useEffect(() => { setCounts(emptyCounts); }, [session?.accountId]);
  const reset = useCallback(() => {
    generation.current++;
    pending.current = false;
    next.current = 0;
    cache.current.clear();
    setTickets([]);
    setTrips({});
    setHasMore(false);
    setLoading(false);
    setError(null);
    void load();
  }, [load]);
  useEffect(() => {
    if (repository.kind !== 'http') return;
    reset();
    return () => { generation.current++; };
  }, [reset, repository.kind]);
  return { tickets, trips, counts, loading, error, load, reset, hasMore };
}
