/**
 * The table phases of dealing (`docs/game-rules.md` §12.9). A pure reducer with no React and no
 * timers; `useTableMotion` drives it.
 */
export type TablePhase = 'rest' | 'fading' | 'covered' | 'dealing';
export type DealKind = 'new' | 'restart';

export type TableMotionState = {
  readonly phase: TablePhase;
  readonly kind: DealKind;
  /** True while the next board does not exist yet (restart running, level being searched for). */
  readonly holding: boolean;
};

export const TABLE_AT_REST: TableMotionState = { phase: 'rest', kind: 'new', holding: false };

/** `animated` is false for the 3D board, which has no fade and no deal. */
export type TableMotionEvent =
  | { readonly type: 'FADE'; readonly kind: DealKind; readonly animated: boolean }
  | { readonly type: 'FADED' }
  | { readonly type: 'RELEASE' }
  | { readonly type: 'READY'; readonly animated: boolean }
  | { readonly type: 'DEALT' }
  | { readonly type: 'RESET' };

/** An event that does not fit the current state returns the same state object. */
export function tableMotionReducer(
  state: TableMotionState,
  event: TableMotionEvent,
): TableMotionState {
  switch (event.type) {
    case 'FADE':
      return state.phase === 'rest'
        ? { phase: event.animated ? 'fading' : 'covered', kind: event.kind, holding: true }
        : state;
    case 'FADED':
      return state.phase === 'fading' ? { ...state, phase: 'covered' } : state;
    case 'RELEASE':
      return state.holding ? { ...state, holding: false } : state;
    case 'READY':
      return state.phase === 'covered' && !state.holding
        ? { ...state, phase: event.animated ? 'dealing' : 'rest' }
        : state;
    case 'DEALT':
      return state.phase === 'dealing' ? { ...state, phase: 'rest' } : state;
    case 'RESET':
      return state.phase === 'rest' && !state.holding
        ? state
        : { ...state, phase: 'rest', holding: false };
  }
}
