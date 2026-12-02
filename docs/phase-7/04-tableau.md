# WP 4 — Tableau Moves and Empty Columns

**Context budget:** Read only the files listed. Do not touch foundation or waste logic.

## Goal

Dispatch tableau stack moves from taps, and make an empty column a valid destination.

## Read first

- `src/presentation/hooks/use-game.ts` (after WP 3)
- `src/presentation/components/tableau-column-view.tsx`
- `src/presentation/components/tableau.tsx`
- `src/presentation/components/game-view.tsx`
- `src/presentation/components/card-view.tsx`
- `tests/components/game-board-components.test.tsx` (only the tableau describe)

## TDD loop

Test file: `tests/components/phase-7/tableau.test.tsx`.

Use a fixture from `tests/fixtures/engine.ts` that has at least two tableau columns and a movable stack.

### Test 1 — empty column calls onColumnPress

1. Render `TableauColumnView` with an empty column and an `onColumnPress` spy.
2. Press `tableau-column-0`.
3. Assert the spy was called with `0`.
4. Run:
   ```bash
   npx jest tests/components/phase-7/tableau.test.tsx -t "empty column calls onColumnPress"
   ```
5. Expected red: the empty column is a `View`, not a `Pressable`.
6. Implement the pressable empty branch.
7. Rerun until green.

### Test 2 — face-down cards are not pressable

1. Render a column with a face-down card.
2. Assert its `CardView` is disabled, or press it and assert `onCardPress` is not called.
3. Run targeted. Pass `disabled={!card.faceUp}`.
4. Rerun until green.

### Test 3 — stack moves to another column

1. Render the hook with the fixture.
2. Select a card that has cards above it in the same category.
3. Call `pressCard` on a card in the destination column.
4. Assert:
   - the move counter dropped by one
   - the stack is in the destination column
   - `selectedCardId` is `null`
5. Run targeted. Extend `pressCard` with the tableau branch.
6. Rerun until green.

### Test 4 — same column re-selects

1. Select a lower face-up card in a column.
2. Press a higher face-up card in the same column.
3. Assert the selection moved to the higher card and moves did not change.
4. Run targeted. Add the same-column branch.
5. Rerun until green.

### Test 5 — empty column destination

1. Select a card.
2. Call `pressColumn(emptyColumnIndex)`.
3. Assert the move happened and moves dropped by one.
4. Run targeted. Implement `pressColumn`.
5. Rerun until green.

### Test 6 — invalid destination costs zero moves

1. Select a card whose category does not match the destination.
2. Press the destination column.
3. Assert moves are unchanged and feedback is `That move is not allowed.`
4. Run targeted. Confirm the engine rejects and the runner shows feedback.
5. Rerun until green.

## Implementation

Add to `use-game.ts`:

```ts
function columnOfCard(state: GameState, cardId: CardId): number | null {
  const index = state.tableau.findIndex((column) => column.includes(cardId));
  return index === -1 ? null : index;
}
```

Extend `pressCard` after the deselect branch:

```ts
if (current.kind === 'tableau') {
  const targetColumn = columnOfCard(state, cardId);
  if (targetColumn === null) {
    return;
  }

  if (targetColumn === current.columnIndex) {
    setSelectionBoth({ kind: 'tableau', cardId, columnIndex: targetColumn });
    return;
  }

  runAction({
    type: 'MOVE_TABLEAU_STACK',
    fromColumnIndex: current.columnIndex,
    cardId: current.cardId,
    toColumnIndex: targetColumn,
  });
  return;
}
```

Add `pressColumn`:

```ts
const pressColumn = useCallback(
  (columnIndex: number) => {
    const selection = selectionRef.current;
    if (selection === null || busyRef.current) {
      return;
    }

    if (selection.kind === 'tableau') {
      if (selection.columnIndex === columnIndex) {
        setSelectionBoth(null);
        return;
      }

      runAction({
        type: 'MOVE_TABLEAU_STACK',
        fromColumnIndex: selection.columnIndex,
        cardId: selection.cardId,
        toColumnIndex: columnIndex,
      });
      return;
    }

    // Waste movement is added in WP 5.
  },
  [runAction, setSelectionBoth],
);
```

Add to `UseGameResult`:

```ts
readonly pressColumn: (columnIndex: number) => void;
```

### Component wiring

`tableau-column-view.tsx`:

- Import `Pressable`.
- Add `onColumnPress?: (columnIndex: number) => void`.
- Render the empty placeholder as a `Pressable` when the callback exists.
- Keep exactly one node per column matching `tableau-column-*`.
- Pass `disabled={!card.faceUp}` to `CardView`.

`tableau.tsx`:

- Add `onColumnPress` and pass it to each `TableauColumnView`.

`game-view.tsx`:

- Add `onColumnPress?: (columnIndex: number) => void`.
- Pass it to `Tableau`.

`game-screen.tsx`:

- Pass `pressCard` and `pressColumn` from `useGame` as `onCardPress` and `onColumnPress`. No earlier work package wired `pressCard`, so without it taps on the board did nothing. A `GameScreen` test in `tableau.test.tsx` covers this.

## Do not

- Do not add waste-to-tableau movement. WP 5.
- Do not add foundation handling. WP 6.
- Do not add rules in components.

## Done when

```bash
npx jest tests/components/phase-7/tableau.test.tsx
npm test
npm run typecheck
npm run lint
```

All pass.
