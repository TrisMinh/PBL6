import { seatLayout } from './seatLayout';
import { seatsForTrip } from './bookingModel';
import type { Seat } from '../../domain/types';

function layout(input: Seat[]) {
  return seatLayout(seatsForTrip(undefined, input), true);
}

test.each([[22, 2, 2], [34, 2, 3], [40, 2, 4], [9, 1, 3], [45, 1, 5]])(
  '%i seats retain their actual deck, row and column even when returned backwards',
  (total, floors, width) => {
    const seats = Array.from({ length: total }, (_, i): Seat => {
      const offset = i % (total / floors);
      return {
        id: String(i), label: 'X' + i, state: 'available',
        deck: Math.floor(i / (total / floors)) + 1,
        row: Math.floor(offset / width) + 1, column: offset % width + 1,
      };
    });
    const { decks } = layout([...seats].reverse());
    expect(decks).toHaveLength(floors);
    for (const seat of seats) {
      expect(decks[seat.deck! - 1]!.rows[seat.row! - 1]![seat.column! - 1]?.id).toBe(seat.label);
    }
    expect(decks.flatMap(d => d.rows.flat()).filter(Boolean)).toHaveLength(total);
  },
);

test('keeps an empty position, a partial final row and unavailable seats', () => {
  const a: Seat = { id: '1', label: 'B11', state: 'booked', deck: 1, row: 1, column: 1 };
  const { decks } = layout([a, { ...a, id: '2', label: 'X', column: 3, state: 'heldByOther' },
    { ...a, id: '3', label: 'A01', row: 2 }]);
  expect(decks[0]!.rows.map(row => row.map(s => s?.status ?? null))).toEqual([
    ['occupied', null, 'held'], ['occupied', null, null],
  ]);
});

test('missing or duplicate coordinates never hide any seat', () => {
  const a: Seat = { id: '1', label: 'A01', state: 'available', deck: 1, row: 1, column: 1 };
  for (const column of [1, undefined, 0]) {
    const result = layout([a, { ...a, column, id: '2', label: 'B01' }]);
    expect(result.flat).toBe(true);
    expect(result.decks[0]!.rows.flat().map(s => s?.id)).toEqual(['A01', 'B01']);
  }
});
