import fc from 'fast-check';
import type { Destination } from '@/presentation/models/destination';
import { findDropTarget, type DropZone } from '@/presentation/drag/drop-zones';

const tableau0: Destination = { kind: 'tableau', columnIndex: 0 };
const tableau1: Destination = { kind: 'tableau', columnIndex: 1 };
const foundation0: Destination = { kind: 'foundation', slotIndex: 0 };

const zones: readonly DropZone[] = [
  { destination: tableau0, rect: { x: 0, y: 100, width: 50, height: 200 } },
  { destination: tableau1, rect: { x: 50, y: 100, width: 50, height: 200 } },
  { destination: foundation0, rect: { x: 0, y: 0, width: 50, height: 100 } },
];

describe('findDropTarget', () => {
  it('returns the tableau destination for a point strictly inside its zone', () => {
    expect(findDropTarget({ x: 25, y: 200 }, zones)).toEqual(tableau0);
  });

  it('returns the foundation destination for a point strictly inside its zone', () => {
    expect(findDropTarget({ x: 25, y: 50 }, zones)).toEqual(foundation0);
  });

  it('includes the left and top edges', () => {
    expect(findDropTarget({ x: 0, y: 100 }, zones)).toEqual(tableau0);
    expect(findDropTarget({ x: 50, y: 150 }, zones)).toEqual(tableau1);
  });

  it('excludes the right and bottom edges', () => {
    expect(findDropTarget({ x: 100, y: 150 }, zones)).toBeNull();
    expect(findDropTarget({ x: 25, y: 300 }, zones)).toBeNull();
  });

  it('resolves a point on the shared edge of adjacent zones to exactly one', () => {
    expect(findDropTarget({ x: 50, y: 200 }, zones)).toEqual(tableau1);
    expect(findDropTarget({ x: 25, y: 100 }, zones)).toEqual(tableau0);
  });

  it('returns null for a point outside every zone', () => {
    expect(findDropTarget({ x: 500, y: 500 }, zones)).toBeNull();
    expect(findDropTarget({ x: -1, y: -1 }, zones)).toBeNull();
  });

  it('returns null when there are no zones', () => {
    expect(findDropTarget({ x: 10, y: 10 }, [])).toBeNull();
  });
});

describe('findDropTarget properties', () => {
  // A row of disjoint rects (column i at x = i * (width + gap)) with distinct destinations.
  const layoutArb = fc.record({
    count: fc.integer({ min: 1, max: 6 }),
    width: fc.integer({ min: 10, max: 50 }),
    height: fc.integer({ min: 10, max: 50 }),
    gap: fc.integer({ min: 0, max: 20 }),
    top: fc.integer({ min: -20, max: 20 }),
  });
  type Layout = { count: number; width: number; height: number; gap: number; top: number };

  const buildZones = (layout: Layout): DropZone[] =>
    Array.from({ length: layout.count }, (_, i) => ({
      destination: { kind: 'tableau', columnIndex: i } as Destination,
      rect: {
        x: i * (layout.width + layout.gap),
        y: layout.top,
        width: layout.width,
        height: layout.height,
      },
    }));

  const insideArb = layoutArb.chain((layout) =>
    fc.record({
      layout: fc.constant(layout),
      index: fc.integer({ min: 0, max: layout.count - 1 }),
      dx: fc.integer({ min: 0, max: layout.width - 1 }),
      dy: fc.integer({ min: 0, max: layout.height - 1 }),
      margins: fc.tuple(
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 0, max: 30 }),
      ),
      useClip: fc.boolean(),
    }),
  );

  it('returns the destination of the one zone containing the point (and its clip)', () => {
    fc.assert(
      fc.property(insideArb, ({ layout, index, dx, dy, margins, useClip }) => {
        const base = buildZones(layout);
        const rect = base[index].rect;
        const point = { x: rect.x + dx, y: rect.y + dy };
        const [l, t, r, b] = margins;
        const clip = { x: point.x - l, y: point.y - t, width: l + r + 1, height: t + b + 1 };
        const zones = base.map((z, i) => (i === index && useClip ? { ...z, clip } : z));
        expect(findDropTarget(point, zones)).toEqual(base[index].destination);
      }),
    );
  });

  it('returns null for a point outside every rect', () => {
    fc.assert(
      fc.property(
        layoutArb,
        fc.integer({ min: 0, max: 1000 }),
        fc.integer({ min: 0, max: 100 }),
        fc.constantFrom('above', 'below', 'left', 'right'),
        (layout, along, away, side) => {
          const zones = buildZones(layout);
          const rowRight = layout.count * (layout.width + layout.gap) - layout.gap;
          const point =
            side === 'above'
              ? { x: along % rowRight, y: layout.top - 1 - away }
              : side === 'below'
                ? { x: along % rowRight, y: layout.top + layout.height + away }
                : side === 'left'
                  ? { x: -1 - away, y: layout.top + (along % layout.height) }
                  : { x: rowRight + away, y: layout.top + (along % layout.height) };
          expect(findDropTarget(point, zones)).toBeNull();
        },
      ),
    );
  });

  it('returns null for a point inside a rect but outside its clip', () => {
    fc.assert(
      fc.property(
        insideArb,
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 1, max: 30 }),
        fc.constantFrom('right', 'left', 'below', 'above'),
        ({ layout, index, dx, dy }, size, gapToPoint, side) => {
          const base = buildZones(layout);
          const rect = base[index].rect;
          const point = { x: rect.x + dx, y: rect.y + dy };
          const clip =
            side === 'right'
              ? { x: point.x + gapToPoint, y: point.y - 5, width: size + 1, height: 11 }
              : side === 'left'
                ? { x: point.x - gapToPoint - size, y: point.y - 5, width: size + 1, height: 11 }
                : side === 'below'
                  ? { x: point.x - 5, y: point.y + gapToPoint, width: 11, height: size + 1 }
                  : { x: point.x - 5, y: point.y - gapToPoint - size, width: 11, height: size + 1 };
          const zones = base.map((z, i) => (i === index ? { ...z, clip } : z));
          expect(findDropTarget(point, zones)).toBeNull();
        },
      ),
    );
  });

  it('does not depend on the order of the zones', () => {
    fc.assert(
      fc.property(
        insideArb,
        fc.integer({ min: -30, max: 400 }),
        fc.integer({ min: -30, max: 100 }),
        fc.integer({ min: 0, max: 5 }),
        fc.boolean(),
        ({ layout, index, margins }, px, py, rotation, probeZone) => {
          const base = buildZones(layout);
          const [l, t, r, b] = margins;
          const rect = base[index].rect;
          const zones = base.map((z, i) =>
            i === index
              ? {
                  ...z,
                  clip: {
                    x: rect.x - l,
                    y: rect.y - t,
                    width: rect.width + l + r,
                    height: rect.height + t + b,
                  },
                }
              : z,
          );
          const point = probeZone ? { x: rect.x + 1, y: rect.y + 1 } : { x: px, y: py };
          const k = rotation % zones.length;
          const rotated = [...zones.slice(k), ...zones.slice(0, k)];
          const expected = findDropTarget(point, zones);
          expect(findDropTarget(point, [...zones].reverse())).toEqual(expected);
          expect(findDropTarget(point, rotated)).toEqual(expected);
        },
      ),
    );
  });
});

describe('findDropTarget with clip', () => {
  const clip = { x: 0, y: 50, width: 100, height: 100 };
  const clipped: DropZone = {
    destination: foundation0,
    rect: { x: 0, y: 0, width: 100, height: 100 },
    clip,
  };

  it('returns null for a point inside the rect but outside the clip', () => {
    expect(findDropTarget({ x: 50, y: 10 }, [clipped])).toBeNull();
  });

  it('returns the destination for a point in the rect and clip intersection', () => {
    expect(findDropTarget({ x: 50, y: 75 }, [clipped])).toEqual(foundation0);
  });

  it('applies the same inclusive and exclusive edge rules to the clip', () => {
    expect(findDropTarget({ x: 50, y: 50 }, [clipped])).toEqual(foundation0);
    expect(findDropTarget({ x: 50, y: 49 }, [clipped])).toBeNull();
    const lowClip: DropZone = {
      destination: foundation0,
      rect: { x: 0, y: 0, width: 100, height: 200 },
      clip: { x: 0, y: 0, width: 100, height: 100 },
    };
    expect(findDropTarget({ x: 50, y: 100 }, [lowClip])).toBeNull();
    expect(findDropTarget({ x: 50, y: 99 }, [lowClip])).toEqual(foundation0);
  });

  it('never matches a zone that lies fully outside its clip', () => {
    const away: DropZone = {
      destination: tableau0,
      rect: { x: 0, y: 0, width: 100, height: 40 },
      clip: { x: 0, y: 100, width: 100, height: 100 },
    };
    expect(findDropTarget({ x: 50, y: 20 }, [away])).toBeNull();
    expect(findDropTarget({ x: 50, y: 120 }, [away])).toBeNull();
  });

  it('does not let a clipped-away zone shadow an unclipped zone it overlaps', () => {
    const under: DropZone = {
      destination: tableau1,
      rect: { x: 0, y: 0, width: 100, height: 100 },
    };
    expect(findDropTarget({ x: 50, y: 10 }, [clipped, under])).toEqual(tableau1);
    expect(findDropTarget({ x: 50, y: 10 }, [under, clipped])).toEqual(tableau1);
  });

  it('behaves as before for a zone without a clip', () => {
    expect(findDropTarget({ x: 25, y: 200 }, zones)).toEqual(tableau0);
    expect(findDropTarget({ x: 100, y: 150 }, zones)).toBeNull();
  });
});
