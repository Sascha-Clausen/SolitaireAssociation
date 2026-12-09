# Phase 17 — Undo with a charge/refund switch (plan)

**Status:** Approved by Erik (2026-12-09); being implemented.

**Goal:** The player can take back the last **card movement**, any number of times up to a depth of 50. One source constant switches between two budget rules: **charge** (the undone move stays spent) and **refund** (the undone move comes back). Incorrect associations are never undone; Undo skips them and takes back the last card movement before them.

## 1. The rules

### What is undoable

| Action | Undoable | Why |
|---|---|---|
| Draw a card | yes | a card moves draw → waste |
| Recycle the waste pile | yes | cards move waste → draw |
| Move a tableau card or stack | yes | |
| Move the top waste card to the tableau | yes | |
| Activate a category card or stack | yes | |
| Correct word assignment (incl. a completing one) | yes | the completion is part of the same action, so cards, `removedCardIds`, `completedCategoryIds` and the slot all return |
| Incorrect word association | **no** | no card moved; it is skipped |
| Grant additional moves | no | no card moved; it is not in the history |
| Restart / load | — | clears the history |

Reading taken: draw and recycle count as card movements, because cards change pile. If you want only tableau/foundation moves undoable, that is a filter change in one function (`isUndoable`).

### Skipping incorrect associations

The history only holds snapshots taken **before an undoable action**. An incorrect association or a grant pushes nothing, so after
`move A → incorrect association → incorrect association → Undo`
the top snapshot is the board before move A, and Undo restores it. The two incorrect attempts are not reverted and stay spent in both modes.

Because the snapshot predates those attempts, the counter is **never** taken from the snapshot. The board comes from the snapshot; `movesRemaining` is computed from the current value:

| Mode | `movesRemaining` after Undo | Net cost of a move that was undone |
|---|---|---|
| `charge` | current value (unchanged) | 1 |
| `refund` | current value + 1 | 0 |

Then `status = resolveGameStatus(restored)`.

Formally: `restored = { ...snapshot, movesRemaining: next, status: resolveGameStatus({ ...snapshot, movesRemaining: next }) }`.

This also makes +5 moves harmless in both modes: a grant only changes the counter, and the counter is never restored from a snapshot, so the history can survive a grant. (The earlier refund plan cleared the history on a grant; that is no longer needed.)

### When Undo is available

| Status | `charge` | `refund` |
|---|---|---|
| `PLAYING`, history not empty | yes | yes |
| `OUT_OF_MOVES`, history not empty | no (nothing left to spend) | yes → back to `PLAYING` with 1 move |
| `LEVEL_COMPLETED` | no | no (so dormant completed-level progress can never be un-recorded) |
| History empty (fresh deal, after restart, after relaunch) | no | no |

The history is in memory only, never saved; a relaunch starts with an empty history.

### Exploit check

Refund mode cannot be used to make guesses free: an incorrect association is never refunded, and an Undo after it reverts the card movement before it, not the guess.

## 2. The switch

- `src/application/undo-mode.ts`: `export type UndoMode = 'charge' | 'refund';` plus the pure helpers `canUndo(mode, state, historyLength)` and `undoneMovesRemaining(mode, current)`.
- `src/infrastructure/services/composition-root.ts`: `export const UNDO_MODE: UndoMode = 'charge';` — **the one line to flip.** It is passed to `createGameSession({ …, undoMode: UNDO_MODE })`.
- `GameSessionDependencies` gains `undoMode: UndoMode`. Tests build sessions in both modes directly; no module mocking.
- The presentation reads the mode only through `session.canUndo()`, so it needs no switch of its own. The one visible difference, Undo on the out-of-moves overlay, appears simply because `canUndo()` is true there in refund mode.

## 3. Application layer (WP1)

`src/application/undo-history.ts` (pure):

```ts
export const MAX_UNDO_DEPTH = 50;
export type UndoHistory = readonly GameState[];
export function isUndoable(action: GameAction, outcome: GameActionOutcome): boolean; // false for GRANT_MOVES and INCORRECT_ASSOCIATION
export function pushUndo(history: UndoHistory, state: GameState): UndoHistory;        // drops the oldest past the cap
export function popUndo(history: UndoHistory): { previous: GameState; history: UndoHistory } | null;
```

`src/application/use-cases/undo-game-action.ts`, modelled on `restart-level.ts`:

```ts
undoGameAction(deps: { games; logger? }, mode, game: ActiveGame, current: GameState, history: UndoHistory)
  -> { result: GameSessionActionResult; history: UndoHistory }
```

- `!canUndo(mode, current, history.length)` → return `current` and the same history, no save.
- Otherwise pop, build `restored` as in §1, `saveGame(...)` through `persistence.ts`, report a save failure without reverting (same contract as `applyGameAction`). `outcome: null`, `rejection: null`.

`src/application/game-session.ts`:

- `let history: UndoHistory = []`.
- `dispatch`: if `result.rejection === null && isUndoable(action, result.outcome)`, push the previous state before assigning the new one.
- `grantAdditionalMoves`: pushes nothing, clears nothing.
- `load`, `restart`: `history = []`.
- New `canUndo(): boolean` and `undo(): Promise<GameSessionActionResult>`; update the `GameSession` doc comment.

No reducer action, no `GameState` change, no validator change, no save-format change.

## 4. Presentation (WP2)

- **`GameActionBar`** (`src/presentation/components/game-action-bar.tsx`): generic row of pill buttons (`id`, `label`, `icon?`, `disabled?`, `onPress`, `testID`, a11y label/hint). Centred, wraps, felt-dark background with a top hairline, 44-pt pills, 0.4 opacity when disabled, `accessibilityRole="button"` and `accessibilityState={{ disabled }}`. An empty array renders nothing.
- **Layout** (`game-view.tsx`): the bar renders inside `GameBoard` after the board `ScrollView`. `FeedbackBanner` and `CategoryCelebration` move into a `flex: 1` board-area wrapper above the bar. `DragLayer` stays full-root. All bar items are disabled while `isDragging`. `GameView` gets an optional `actions` prop (default `[]`), built in `GameScreen`.
- **`useGame`**: `canUndo` state, reset with the `sessionKey` block, refreshed from `session.canUndo()` after load and after every `runOperation` (guarded by `isCurrent()`). `undo()` clears `celebration`, runs `runOperation(s => s.undo(), null)` (no haptic cue), then shows the `feedback.moveUndone` banner so VoiceOver announces it. Selection clears through the existing `finally`.
- **`OutOfMovesOverlay`**: optional `onUndo`; when `canUndo` is true the overlay shows Undo first (only reachable in refund mode).
- **Strings**: `game.undo` ("Undo"), `game.undoHint` ("Takes back your last card move"), `feedback.moveUndone` ("Move undone."), `overlays.undo`.

## 5. Tests, red first

Application, each case run in **both modes** (`describe.each(['charge', 'refund'])`) unless marked:

- Each undoable action (draw, recycle, tableau move, waste move, activate, assign, completing assign) restores the exact prior board.
- Counter: charge unchanged; refund +1.
- Move → incorrect → incorrect → Undo: board equals the board before the move; counter = charge: current, refund: current + 1 (the two attempts stay spent).
- Incorrect association with no earlier card move: Undo is unavailable and does nothing.
- Grant between a move and Undo: the +5 is kept.
- Repeated Undo walks back to the initial deal, then is a no-op without a save.
- `OUT_OF_MOVES`: charge refuses without a save; refund restores `PLAYING` with 1 move and saves.
- `LEVEL_COMPLETED`: refused in both, no save.
- Rejected actions push nothing; restart and load clear the history.
- Save failure is reported and the undo stands; the saved state passes `validateGameState`.
- Depth cap: 51 moves, 50 undos, the oldest dropped.

Presentation and components:

- `canUndo` transitions; undo clears selection and celebration; a second undo while busy does nothing; "Move undone." banner shows.
- `GameActionBar`: nothing for `[]`, `onPress`, disabled state, role, label, testIDs.
- Game screen: Undo disabled on load, enabled after a move, still enabled after only an incorrect association when a card move came before, disabled at completion and during a drag; the hint banner renders above the bar.
- Out-of-moves overlay: Undo shown and working with a refund session, absent with a charge session.

## 6. Docs and process

- WP0: copy this plan to `docs/undo-plan.md`, register it in `tests/architecture/docs.test.ts` (`LINE_BUDGETS`, `OPEN_PHASE_PLANS`), set Phase 17 open in `AGENTS.md` Status.
- `docs/game-rules.md`: §9 note that Undo costs nothing extra; new §10.6 "Undo" with §1 of this plan (both modes, which one is active, the skip rule); §10.3 table gains Undo per status; §12.2 the Undo button. Budget is 532 of 750, no change needed.
- `docs/ui.md`: `GameActionBar` in the §3 tree, the board area shrinking above the bar, `canUndo`/`undo` in the §4 hook.
- `docs/architecture.md`: replace "Undo, hints, ads and sound are deferred" with the locked decision (session snapshot stack, depth 50, in memory, card movements only, `UNDO_MODE` switch).
- `AGENTS.md` key decisions: one line on the undo history and the switch.
- WP1 application → WP2 presentation → WP3 gate, each through `/tdd-cycle`.
- WP3 gate: `npm test`, `typecheck`, `lint`, `test:coverage`; iPhone check in **both** modes (bar and hint placement on 4–6 columns, undo after an incorrect association, undo from the overlay in refund mode, no undo during a drag); delete the plan, add the Phase 17 row to `docs/history.md`, close the phase in `AGENTS.md`.

## Effort

About one normal phase. Roughly 80% is shared (history, session, bar, layout, hook, docs). The switch adds about 20–25%, mostly running the application tests in both modes; the code difference is `undoneMovesRemaining` and one row of `canUndo`.

## Risks

- The bar takes about 56 pt plus the bottom inset from the board, so 6-column levels scroll a little more.
- Refund mode can lift `OUT_OF_MOVES` up to 50 times per session; the depth cap is the only brake.
- After a relaunch the history is empty, so a restored `OUT_OF_MOVES` save can only use +5 or restart.
