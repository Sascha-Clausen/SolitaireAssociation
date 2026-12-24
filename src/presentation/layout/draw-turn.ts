/** The turn of a drawn card (`docs/game-rules.md` §7.1). Every number to tune lives here. */
import { spacing } from '../theme';
import { wasteStripWidth } from './card-layout';

export const DRAW_TURN_MS = 300;
/** The gap between the draw pile and the waste pile. */
export const PILE_GAP = spacing.md;
/** How much larger the card looks while it stands on its edge, nearest to the player. */
const LIFT = 0.08;

/** How far right of its place in the fan the draw pile is; place 0 is beside the pile. */
export function drawTurnDistance(cardWidth: number, place: number): number {
  return cardWidth + PILE_GAP + place * wasteStripWidth(cardWidth);
}

export type DrawTurnPose = {
  readonly translateX: number;
  readonly scale: number;
  /** The `rotateY` in degrees of the side that shows, never past its edge. */
  readonly angle: number;
  readonly showsFace: boolean;
};

/**
 * The card at `progress` (0 to 1) of its turn. It goes over like the page of a book whose spine
 * lies halfway between the two piles: its right edge rises towards the player and lands left.
 */
export function drawTurnPose(progress: number, distance: number): DrawTurnPose {
  'worklet';
  const turned = Math.PI * progress;
  const showsFace = progress >= 0.5;
  return {
    translateX: (distance * (1 + Math.cos(turned))) / 2,
    scale: 1 + LIFT * Math.sin(turned),
    angle: (showsFace ? 180 : 0) - 180 * progress,
    showsFace,
  };
}
