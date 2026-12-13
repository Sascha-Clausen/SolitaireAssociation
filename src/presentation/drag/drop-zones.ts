import type { Destination } from '@/presentation/models/destination';

export type Rect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

export type Point = {
  readonly x: number;
  readonly y: number;
};

export type DropZone = {
  readonly destination: Destination;
  readonly rect: Rect;
  readonly clip?: Rect;
  /** True when the dragged cards may legally move here; read by `aimDrop`, not `findDropTarget`. */
  readonly legal?: boolean;
  /** Where the center of a card that lands here ends up, for a thrown card's flight. */
  readonly land?: Point;
};

export const contains = (rect: Rect, point: Point): boolean =>
  point.x >= rect.x &&
  point.x < rect.x + rect.width &&
  point.y >= rect.y &&
  point.y < rect.y + rect.height;

export const findDropTarget = (point: Point, zones: readonly DropZone[]): Destination | null =>
  zones.find((zone) => contains(zone.rect, point) && (!zone.clip || contains(zone.clip, point)))
    ?.destination ?? null;
