# WP 6 — Foundation: Activation, Assignment, Incorrect Association

**Context budget:** Read only the files listed. Do not touch completion/navigation yet.

## Goal

Activate a category card in a slot, assign words to an active slot, and show feedback for incorrect associations.

## Read first

- `src/presentation/hooks/use-game.ts` (after WP 5)
- `src/presentation/components/foundation.tsx`
- `src/presentation/components/foundation-slot-view.tsx`
- `src/domain/models/game-action.ts` (`ASSIGN_WORD` outcome)
- `src/presentation/strings.ts` (`feedback` section)
- `tests/fixtures/engine.ts`

## TDD loop

Test file: `tests/components/phase-7/foundation.test.tsx`.

Use a fixture with one category and a small required word count.

### Test 1 — activate a category from the tableau

1. Select the category card.
2. Call `pressFoundationSlot(0)`.
3. Assert:
   - the slot has the category card
   - moves dropped by one
   - selection is cleared
4. Run:
   ```bash
   npx jest tests/components/phase-7/foundation.test.tsx -t "activate a category from the tableau"
   ```
5. Expected red: `pressFoundationSlot` does not exist.
6. Implement the category branch.
7. Rerun until green.

### Test 2 — assign a correct word

1. Activate the category.
2. Select a matching word.
3. Call `pressFoundationSlot(0)`.
4. Assert the assigned count increased and moves dropped by one.
5. Run targeted. Implement the word branch.
6. Rerun until green.

### Test 3 — assign from the waste

1. Draw until the matching word is on top of the waste.
2. Select it and assign it.
3. Assert the waste shrank and the assigned count increased.
4. Run targeted. The engine already supports this; confirm the source lookup works.
5. Rerun until green.

### Test 4 — incorrect association

1. Select a word from a different category.
2. Assign it to the active slot.
3. Assert:
   - one move was deducted
   - the word stayed in its original location
   - `feedback?.message` contains `does not belong to`
4. Run targeted. Confirm `toFeedback` handles `INCORRECT_ASSOCIATION`.
5. Rerun until green.

### Test 5 — category completion frees the slot

1. Assign every required word for the category.
2. Assert:
   - the category is in `completedCategoryIds`
   - the slot is empty again
   - feedback contains `complete!`
3. Run targeted. This should already work through the engine and `toFeedback`.
4. Rerun until green.

### Test 6 — no selection is a no-op

1. Call `pressFoundationSlot(0)` with no selection.
2. Assert state and moves are unchanged.
3. Run targeted. Add the null guard.
4. Rerun until green.

### Test 7 — invalid slot target costs zero moves

1. Select a word and assign it to an empty slot.
2. Assert moves are unchanged and feedback is `That move is not allowed.`
3. Run targeted.
4. Rerun until green.

## Implementation

Add `pressFoundationSlot`:

```ts
const pressFoundationSlot = useCallback(
  (slotIndex: number) => {
    const session = sessionRef.current;
    const selection = selectionRef.current;
    if (!session || selection === null || busyRef.current) {
      return;
    }

    const card = session.getState().cards[selection.cardId];
    if (!card) {
      setSelectionBoth(null);
      return;
    }

    if (card.type === 'category') {
      runAction({ type: 'ACTIVATE_CATEGORY', cardId: selection.cardId, slotIndex });
      return;
    }

    runAction({ type: 'ASSIGN_WORD', cardId: selection.cardId, slotIndex });
  },
  [runAction, setSelectionBoth],
);
```

Add to `UseGameResult`:

```ts
readonly pressFoundationSlot: (slotIndex: number) => void;
```

`GameScreen` passes `pressFoundationSlot` to `GameView`; `GameView` already forwards `onFoundationSlotPress` to every slot.

## Do not

- Do not add the completion overlay or next-level navigation. WP 8.
- Do not pre-check word/category matching in the hook. Dispatch and let the engine decide.
- Do not hide invalid-association feedback behind the overlay.

## Done when

```bash
npx jest tests/components/phase-7/foundation.test.tsx
npm test
npm run typecheck
npm run lint
```

All pass.
