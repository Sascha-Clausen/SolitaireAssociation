/**
 * The table phases of dealing (`docs/game-rules.md` §12.9). A pure reducer with no React and no
 * timers; `useTableMotion` drives it.
 */
export type TablePhase = 'rest' | 'fading' | 'covered' | 'shuffling' | 'dealing';
export type DealKind = 'new' | 'restart';

export type TableMotionState = {
  readonly phase: TablePhase;
  readonly kind: DealKind;
  /** True while the next board does not exist yet (restart running, level being searched for). */
  readonly holding: boolean;
  /** True for a deal that follows a shuffle, so the deck starts in the centre. */
  readonly fromCentre: boolean;
};

export const TABLE_AT_REST: TableMotionState = {
  phase: 'rest',
  kind: 'new',
  holding: false,
  fromCentre: false,
};

/** `animated` is false for the 3D board, which has no fade and no deal. */
export type TableMotionEvent =
  | { readonly type: 'FADE'; readonly kind: DealKind; readonly animated: boolean }
  | { readonly type: 'FADED' }
  | { readonly type: 'SHUFFLE' }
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
        ? {
            phase: event.animated ? 'fading' : 'covered',
            kind: event.kind,
            holding: true,
            fromCentre: false,
          }
        : state;
    case 'FADED':
      return state.phase === 'fading' ? { ...state, phase: 'covered' } : state;
    case 'SHUFFLE':
      return state.phase === 'covered' ? { ...state, phase: 'shuffling' } : state;
    case 'RELEASE':
      return state.holding ? { ...state, holding: false } : state;
    case 'READY':
      return (state.phase === 'covered' || state.phase === 'shuffling') && !state.holding
        ? {
            ...state,
            phase: event.animated ? 'dealing' : 'rest',
            fromCentre: state.phase === 'shuffling',
          }
        : state;
    case 'DEALT':
      return state.phase === 'dealing' ? { ...state, phase: 'rest' } : state;
    case 'RESET':
      return state.phase === 'rest' && !state.holding
        ? state
        : { ...state, phase: 'rest', holding: false };
  }
}
