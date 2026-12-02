# WP 7 — Out-of-Moves Overlay and +5 Moves

**Context budget:** Read only the files listed. Do not touch completion/navigation.

## Goal

Show the out-of-moves overlay at zero moves and make the demo +5 button resume play.

## Read first

- `src/presentation/screens/game-screen.tsx` (after WP 6)
- `src/presentation/components/game-view.tsx` (`onGrantMoves` prop)
- `src/presentation/components/out-of-moves-overlay.tsx`
- `src/presentation/hooks/use-game.ts` (`grantMoves`)
- `tests/fixtures/engine.ts` (`createLevelFromSpec`)

## TDD loop

Test file: `tests/components/phase-7/out-of-moves.test.tsx`.

Build a level with `createLevelFromSpec({ moves: 1, ... })` and at least one drawable card.

### Test 1 — overlay appears at zero moves

1. Render `GameScreen` with the one-move level.
2. Press `draw-pile-button`.
3. `await waitFor` until `out-of-moves-overlay` is visible.
4. Run:
   ```bash
   npx jest tests/components/phase-7/out-of-moves.test.tsx -t "overlay appears at zero moves"
   ```
5. Expected red only if `GameScreen` is not wired for gameplay yet. WP 3–6 should make this pass.
6. If red, wire the missing `onDraw` prop.

### Test 2 — grant adds five moves and hides the overlay

1. With the overlay visible, press `grant-moves-button`.
2. Assert:
   - the overlay disappears
   - the move counter shows `5`
   - feedback is `+5 moves added.`
3. Run targeted. Pass `onGrantMoves={grantMoves}` from `GameScreen`.
4. Rerun until green.

### Test 3 — play continues after granting

1. Grant moves.
2. Press the draw button again.
3. Assert moves become 4 and the waste pile changed.
4. Run targeted.
5. Rerun until green.

### Test 4 — gameplay is rejected before granting

1. With the overlay visible, try pressing a tableau card.
2. Assert no selection appears and moves stay at zero.
3. Run targeted. The engine rejects actions in `OUT_OF_MOVES`; the hook must ignore or show no selection.
4. Rerun until green.

## Implementation

In `GameScreen`, destructure `grantMoves` from `useGame` and pass:

```tsx
onGrantMoves={grantMoves}
```

`GameView` already forwards it to `OutOfMovesOverlay`.

No selector changes are needed: `viewModel.isOutOfMoves` already comes from the game status.

## Do not

- Do not add a real advertisement SDK.
- Do not grant moves while `LEVEL_COMPLETED`.
- Do not add the restart confirmation here. WP 9.
- Do not add a new overlay component.

## Done when

```bash
npx jest tests/components/phase-7/out-of-moves.test.tsx
npm test
npm run typecheck
npm run lint
```

All pass.
