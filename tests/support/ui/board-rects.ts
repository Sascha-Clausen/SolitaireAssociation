import { View } from 'react-native';
import type { BoardPlace, BoardRects } from '@/presentation/components/card-rects';
import type { Rect } from '@/presentation/drag/drop-zones';

/** A distinct rectangle per place, so a flight has a start and an end. */
export function rectOf(place: BoardPlace): Rect {
  const x = place.kind === 'card' ? place.cardId.length * 10 : place.kind === 'slot' ? 200 : 300;
  const y = place.kind === 'slot' ? 100 + place.slotIndex * 10 : 400;
  return { x, y, width: 60, height: 84 };
}

/** Board places under Jest, where no view can be measured. `missing` places cannot be either. */
export function fakeBoardRects(missing: (place: BoardPlace) => boolean = () => false): BoardRects {
  return {
    register: () => () => undefined,
    registerPlace: () => () => undefined,
    measure: () => Promise.resolve(null),
    measureView: () => Promise.resolve(null),
    measureNow: (place) => (missing(place) ? null : rectOf(place)),
    measureViewNow: () => ({ x: 0, y: 0, width: 390, height: 800 }),
  };
}

/**
 * Gives every mounted view a rectangle, so the board measures through its real refs. Returns the
 * call that takes it away again.
 */
export function measureEveryView(): () => void {
  const views = View.prototype as unknown as { getBoundingClientRect?: () => Rect };
  views.getBoundingClientRect = () => ({ x: 10, y: 20, width: 60, height: 84 });
  return () => {
    delete views.getBoundingClientRect;
  };
}
