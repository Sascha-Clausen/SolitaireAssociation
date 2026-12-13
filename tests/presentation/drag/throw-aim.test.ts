import type { Destination } from '@/presentation/models/destination';
import type { DropZone } from '@/presentation/drag/drop-zones';
import { aimDrop, type AimOptions } from '@/presentation/drag/throw-aim';

const col = (columnIndex: number): Destination => ({ kind: 'tableau', columnIndex });
const slot = (slotIndex: number): Destination => ({ kind: 'foundation', slotIndex });

// Foundation row on top (y 0-100), three tableau columns below (y 200-600), 100 wide, 20 gap.
const zonesOf = (legal: readonly boolean[]): readonly DropZone[] => [
  ...[0, 1, 2].map((i) => ({
    destination: slot(i),
    rect: { x: i * 120, y: 0, width: 100, height: 100 },
    legal: false,
  })),
  ...[0, 1, 2].map((i) => ({
    destination: col(i),
    rect: { x: i * 120, y: 200, width: 100, height: 400 },
    legal: legal[i],
  })),
];

const opts: AimOptions = { minSpeed: 800, coneDegrees: 30, nearRadius: 100, help: true };
const still = { x: 0, y: 0 };

describe('aimDrop', () => {
  it('drops on the pile under the finger at any speed, even an illegal one', () => {
    const zones = zonesOf([false, true, false]);
    const slow = aimDrop({ x: 50, y: 300 }, still, zones, col(1), opts);
    expect(slow).toEqual({ destination: col(0), redirected: false });
    const fast = aimDrop({ x: 50, y: 300 }, { x: 2000, y: 0 }, zones, col(2), opts);
    expect(fast).toEqual({ destination: col(0), redirected: false });
  });

  it('throws at the legal column inside the cone', () => {
    const zones = zonesOf([false, false, true]);
    // From empty felt between rows, flicking right and down toward column 2.
    const result = aimDrop({ x: 60, y: 150 }, { x: 1500, y: 1500 }, zones, col(0), opts);
    expect(result).toEqual({ destination: col(2), redirected: true });
  });

  it('ignores illegal columns when throwing and snaps back when none is in the cone', () => {
    const zones = zonesOf([false, false, false]);
    const result = aimDrop({ x: 60, y: 650 }, { x: 0, y: 2000 }, zones, col(0), opts);
    expect(result).toEqual({ destination: null, redirected: false });
  });

  it('throws from the source column and never back at it', () => {
    const zones = zonesOf([true, true, false]);
    const result = aimDrop({ x: 60, y: 400 }, { x: 2000, y: 0 }, zones, col(0), opts);
    expect(result).toEqual({ destination: col(1), redirected: true });
  });

  it('prefers the smallest angle, then the nearest', () => {
    const zones = zonesOf([true, true, true]);
    // Flick straight right from the left of everything: col 1 and 2 both on the line; col 1 nearer.
    const result = aimDrop({ x: -50, y: 400 }, { x: 2000, y: 0 }, zones, null, opts);
    expect(result.destination).toEqual(col(0));
    const aimed = aimDrop({ x: 60, y: 150 }, { x: 0, y: -2000 }, zones, col(1), opts);
    expect(aimed.destination).toEqual(slot(0));
  });

  it('aims at foundation slots by position, ignoring legality', () => {
    const zones = zonesOf([false, false, false]);
    const result = aimDrop({ x: 160, y: 300 }, { x: 600, y: -2000 }, zones, col(1), opts);
    expect(result).toEqual({ destination: slot(1), redirected: true });
  });

  it('does not throw below the minimum speed; it forgives a near miss instead', () => {
    const zones = zonesOf([false, true, false]);
    // Over the gap just left of column 1.
    const result = aimDrop({ x: 110, y: 300 }, { x: -100, y: 0 }, zones, col(0), opts);
    expect(result).toEqual({ destination: col(1), redirected: true });
  });

  it('redirects a slow drop on an illegal column to the nearest legal one in reach', () => {
    const zones = zonesOf([false, true, false]);
    const result = aimDrop({ x: 95, y: 300 }, still, zones, col(2), opts);
    expect(result).toEqual({ destination: col(1), redirected: true });
  });

  it('snaps back when nothing is within the near radius', () => {
    const zones = zonesOf([true, false, false]);
    const result = aimDrop({ x: 300, y: 700 }, still, zones, col(2), opts);
    expect(result).toEqual({ destination: null, redirected: false });
  });

  it('near miss to a foundation slot by position, even a wrong one', () => {
    const zones = zonesOf([false, false, false]);
    const result = aimDrop({ x: 110, y: 130 }, still, zones, col(2), opts);
    expect(result).toEqual({ destination: slot(0), redirected: true });
  });

  it('leaves a slow drop back on the source column alone', () => {
    const zones = zonesOf([false, true, false]);
    const result = aimDrop({ x: 60, y: 300 }, still, zones, col(0), opts);
    expect(result).toEqual({ destination: col(0), redirected: false });
  });

  it('with help off lands only under the finger', () => {
    const zones = zonesOf([false, true, false]);
    const off = { ...opts, help: false };
    expect(aimDrop({ x: 110, y: 300 }, still, zones, col(0), off).destination).toBeNull();
    expect(
      aimDrop({ x: 60, y: 150 }, { x: 0, y: 2000 }, zones, col(0), off).destination,
    ).toBeNull();
    expect(aimDrop({ x: 50, y: 300 }, { x: 2000, y: 0 }, zones, col(1), off).destination).toEqual(
      col(0),
    );
  });

  it('prefers a foundation slot over a column when both are in the cone', () => {
    const zones = zonesOf([true, true, true]);
    // Flick straight up from the felt below the foundation row: slot 1 is above column 1.
    const result = aimDrop({ x: 170, y: 150 }, { x: 0, y: -2000 }, zones, col(0), opts);
    expect(result).toEqual({ destination: slot(1), redirected: true });
    // A flick down at the columns still reaches them.
    const down = aimDrop({ x: 170, y: 150 }, { x: 0, y: 2000 }, zones, col(0), opts);
    expect(down.destination).toEqual(col(1));
  });

  it('never turns a slow drop on a rejecting column into a foundation move', () => {
    // The column's top edge is within reach of slot 0, but a rejected column drop is free and a
    // wrong slot costs a move: the drop stays on the column and is rejected as usual.
    const zones = zonesOf([false, false, false]);
    const result = aimDrop({ x: 50, y: 200 }, still, zones, col(2), opts);
    expect(result).toEqual({ destination: col(0), redirected: false });
  });

  it('aims only at the visible part of a clipped zone', () => {
    // The tableau scrolls sideways: column 2 is scrolled out of view, column 1 half visible.
    const clip = { x: 0, y: 0, width: 170, height: 1000 };
    const zones = zonesOf([false, true, true]).map((zone) =>
      zone.destination.kind === 'tableau' ? { ...zone, clip } : zone,
    );
    const thrown = aimDrop({ x: 50, y: 650 }, { x: 2000, y: 0 }, zones, col(0), {
      ...opts,
      coneDegrees: 60,
    });
    expect(thrown.destination).toEqual(col(1));
    const hidden = zonesOf([false, false, true]).map((zone) =>
      zone.destination.kind === 'tableau' ? { ...zone, clip } : zone,
    );
    expect(
      aimDrop({ x: 50, y: 650 }, { x: 2000, y: 0 }, hidden, col(0), opts).destination,
    ).toBeNull();
    expect(aimDrop({ x: 230, y: 300 }, still, hidden, col(0), opts).destination).toBeNull();
  });
});
