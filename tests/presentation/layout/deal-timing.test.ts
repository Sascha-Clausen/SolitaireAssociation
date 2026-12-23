import {
  CARD_FLIGHT_MS,
  DEAL_MS,
  DECK_MOVE_MS,
  TOP_FLIP_MS,
  dealSchedule,
  flightProgress,
  flipScale,
} from '@/presentation/layout/deal-timing';

const cellsOf = (lengths: readonly number[]) =>
  dealSchedule(lengths, false).flights.map((flight) => [flight.columnIndex, flight.rowIndex]);

describe('dealSchedule', () => {
  it('deals row by row, left to right', () => {
    expect(cellsOf([1, 2, 3])).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [1, 1],
      [2, 1],
      [2, 2],
    ]);
    const order = cellsOf([3, 4, 5, 6]);
    expect(order).toHaveLength(18);
    expect(order.slice(0, 4)).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
    ]);
    expect(order.at(-1)).toEqual([3, 5]);
  });

  it('skips empty and short columns', () => {
    expect(cellsOf([2, 0, 1])).toEqual([
      [0, 0],
      [2, 0],
      [0, 1],
    ]);
  });

  it.each([[[3, 4, 5, 6]], [[3, 4, 5, 6, 7]], [[3, 4, 5, 6, 7, 8]], [[14, 14, 14, 14, 14, 14]]])(
    'lands the last card when the top cards flip: %j',
    (lengths) => {
      const { flights, flipStartMs } = dealSchedule(lengths, false);

      expect(flipStartMs).toBe(DEAL_MS - TOP_FLIP_MS);
      expect(flights[0].startMs).toBe(0);
      expect(flights.at(-1)!.startMs + CARD_FLIGHT_MS).toBeCloseTo(flipStartMs);
      const steps = flights
        .slice(1)
        .map((flight, index) => flight.startMs - flights[index].startMs);
      steps.forEach((step) => expect(step).toBeCloseTo(steps[0]));
    },
  );

  it('waits for the deck to reach the pile when it comes from the centre', () => {
    const { flights, flipStartMs } = dealSchedule([3, 3], true);

    expect(flights[0].startMs).toBe(DECK_MOVE_MS);
    expect(flights.at(-1)!.startMs + CARD_FLIGHT_MS).toBeCloseTo(flipStartMs);
  });

  it('handles one card and no card', () => {
    expect(dealSchedule([1], false).flights).toEqual([{ columnIndex: 0, rowIndex: 0, startMs: 0 }]);
    expect(dealSchedule([], false).flights).toEqual([]);
    expect(dealSchedule([0, 0], false).flights).toEqual([]);
  });
});

describe('flightProgress', () => {
  it('eases out from 0 to 1 and stays clamped', () => {
    expect(flightProgress(0, 100)).toBe(0);
    expect(flightProgress(100, 100)).toBe(0);
    expect(flightProgress(100 + CARD_FLIGHT_MS / 2, 100)).toBeCloseTo(0.875);
    expect(flightProgress(100 + CARD_FLIGHT_MS, 100)).toBe(1);
    expect(flightProgress(DEAL_MS, 100)).toBe(1);
  });
});

describe('flipScale', () => {
  const start = DEAL_MS - TOP_FLIP_MS;

  it('closes the back, then opens the face', () => {
    expect(flipScale(0, start)).toEqual({ back: 1, face: 0 });
    expect(flipScale(start, start)).toEqual({ back: 1, face: 0 });
    expect(flipScale(start + TOP_FLIP_MS / 4, start)).toEqual({ back: 0.5, face: 0 });
    expect(flipScale(start + TOP_FLIP_MS / 2, start)).toEqual({ back: 0, face: 0 });
    expect(flipScale(start + (TOP_FLIP_MS * 3) / 4, start)).toEqual({ back: 0, face: 0.5 });
    expect(flipScale(DEAL_MS + 100, start)).toEqual({ back: 0, face: 1 });
  });
});
