import { useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import type { TravelRepository } from '../../repositories/contracts/TravelRepository';

export function useLiveRoutes(repository: TravelRepository, origin: string, destinationPicker: boolean): {
  routes: Array<{ origin: string; destination: string; tripCount: number }>;
  places: string[] | undefined;
  error: string | null;
} {
  const focused = useIsFocused();
  const [routes, setRoutes] = useState<Array<{ origin: string; destination: string; tripCount: number }>>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!focused || repository.kind !== 'http' || !repository.listRoutes) return;
    let active = true;
    void repository.listRoutes().then((result) => {
      if (!active) return;
      setError(result.ok ? null : result.message);
      if (result.ok) setRoutes(result.value);
    });
    return () => { active = false; };
  }, [repository, focused]);

  const destinations = routes.filter((route) => !origin || route.origin === origin).map((route) => route.destination);
  const origins = routes.map((route) => route.origin);
  const places = repository.kind === 'http' && routes.length
    ? [...new Set(destinationPicker && destinations.length ? destinations : origins)]
    : undefined;
  return { routes, places, error };
}
