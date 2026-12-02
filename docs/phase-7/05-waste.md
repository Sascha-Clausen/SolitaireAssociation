# WP 5 — Waste Movement

**Context budget:** Read only the files listed. Do not touch foundation logic.

## Goal

Move the top waste card to a tableau column through taps.

## Read first

- `src/presentation/hooks/use-game.ts` (after WP 4)
- `src/presentation/components/waste-pile.tsx`
- `src/presentation/selectors/game-view-model.ts` (`WastePileViewModel`)
- `tests/fixtures/engine.ts`

## TDD loop

Test file: `tests/components/phase-7/piles.test.tsx`.

Build a small deterministic level with `createLevelFromSpec` where the top waste card matches a destination column. Draw first if needed.

### Test 1 — selecting the waste top

1. Load the fixture and draw until the waste pile has a card.
2. Call `pressCard(topWasteCardId)`.
3. Assert `selectedCardId` is the waste card.
4. Run:
   ```bash
   npx jest tests/components/phase-7/piles.test.tsx -t "selecting the waste top"
   ```
5. Expected red only if selection is not wired for the waste. WP 2 should already handle it.
6. If it is already green, keep the test and move on.

### Test 2 — waste to a matching column

1. Select the top waste card.
2. Call `pressCard` on a card in a matching destination column.
3. Assert:
   - the waste pile shrank by one
   - the card is now in the destination column
   - moves dropped by one
4. Run targeted. Extend `pressCard` for `kind: 'waste'`.
5. Rerun until green.

### Test 3 — waste to an empty column

1. Select the top waste card.
2. Call `pressColumn(emptyColumnIndex)`.
3. Assert the move happened and moves dropped by one.
4. Run targeted. Fill the waste branch in `pressColumn`.
5. Rerun until green.

### Test 4 — invalid destination costs zero moves

1. Select the top waste card.
2. Call `pressColumn` with a non-matching column.
3. Assert moves are unchanged and feedback is `That move is not allowed.`
4. Run targeted.
5. Rerun until green.

### Test 5 — older waste cards are inert

1. Render `WastePile` with at least two cards.
2. Press a non-top card.
3. Assert `onCardPress` was not called.
4. Run targeted. This should already pass because `WastePile` disables non-top cards.
5. Rerun until green.

## Implementation

In `pressCard`, replace the temporary waste comment with:

```ts
const targetColumn = columnOfCard(state, cardId);
if (targetColumn === null) {
  return;
}

runAction({ type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: targetColumn });
```

In `pressColumn`, replace the temporary waste comment with:

```ts
runAction({ type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: columnIndex });
```

No new action types are needed. The engine already validates waste moves.

## Do not

- Do not add foundation activation or assignment. WP 6.
- Do not allow moving a non-top waste card.
- Do not change `WastePile` unless its top-only behavior regressed.

## Done when

```bash
npx jest tests/components/phase-7/piles.test.tsx
npm test
npm run typecheck
npm run lint
```

All pass.
