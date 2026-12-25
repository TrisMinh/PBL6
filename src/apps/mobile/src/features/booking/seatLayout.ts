import type { BookingSeat } from './bookingModel';

export type SeatRow = (BookingSeat | null)[];

export function seatLayout(seats: BookingSeat[], fromApi: boolean) {
  const positions = new Set<string>();
  const positioned = seats.every(({ floor, row, column }) => {
    const key = [floor, row, column].join(':');
    if (!floor || positions.has(key) ||
        ![Number(floor), row, column].every(n => n != null && Number.isSafeInteger(n) && n > 0)) {
      return false;
    }
    positions.add(key);
    return true;
  });
  // Old responses have no coordinates. Never infer decks from capacity or seat labels.
  const flat = fromApi && !positioned;
  const floors = flat ? [''] : [...new Set(seats.map(s => s.floor))].sort(
    (a, b) => a.localeCompare(b, 'en', { numeric: true }),
  );
  const decks = floors.map(floor => {
    const items = flat ? seats : seats.filter(s => s.floor === floor);
    const rows: SeatRow[] = [];
    if (!positioned) {
      for (let i = 0; i < items.length; i += 4) rows.push(items.slice(i, i + 4));
    } else {
      // Preserve missing cells without allocating an unbounded matrix for sparse coordinates.
      const columns = [...new Set(items.map(s => s.column!))].sort((a, b) => a - b);
      const slots = columns.at(-1)! <= 32
        ? Array.from({ length: columns.at(-1)! }, (_, i) => i + 1)
        : columns;
      const byRow = new Map<number, Map<number, BookingSeat>>();
      for (const seat of items) {
        const cells = byRow.get(seat.row!) ?? new Map<number, BookingSeat>();
        cells.set(seat.column!, seat);
        byRow.set(seat.row!, cells);
      }
      for (const row of [...byRow.keys()].sort((a, b) => a - b)) {
        rows.push(slots.map(column => byRow.get(row)!.get(column) ?? null));
      }
    }
    return { floor, rows };
  });
  return { decks, flat };
}
