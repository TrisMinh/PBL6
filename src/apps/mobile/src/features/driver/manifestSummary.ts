import type { ManifestEntry } from '../../domain/types';

export function manifestSummary(rows: ManifestEntry[]): { boarded: number; capacity: number } {
  const active = rows.filter(
    (row) => !row.status || row.status === 'issued' || row.status === 'checkedIn',
  );
  return { boarded: active.filter((row) => row.checkedIn).length, capacity: active.length };
}
