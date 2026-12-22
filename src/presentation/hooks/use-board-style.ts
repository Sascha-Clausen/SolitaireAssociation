import type { BoardStyle } from '@/application/options/app-options';
import { useAppOptions } from './use-app-options';

/** The board the game screen shows now, from the Board advanced setting (ADR-0034). */
export function useBoardStyle(): BoardStyle {
  return useAppOptions().boardStyle;
}
