import { DEFAULT_APP_OPTIONS, type AppOptions } from '@/application/options/app-options';

/** The drag tunables; the game screen takes them from the options (`docs/game-rules.md` §12.4). */
export type DragConfig = {
  readonly minDistance: number;
  readonly snapBackMs: number;
  readonly ghostScale: number;
};

export function dragConfigOf(options: AppOptions): DragConfig {
  return {
    minDistance: options.dragMinDistance,
    snapBackMs: options.dragSnapBackMs,
    ghostScale: options.dragGhostScale,
  };
}

export const DEFAULT_DRAG_CONFIG: DragConfig = dragConfigOf(DEFAULT_APP_OPTIONS);
