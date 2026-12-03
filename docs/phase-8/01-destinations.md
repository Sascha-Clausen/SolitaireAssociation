# WP 1 — Selection Model and Valid-Destination Flags

**Context budget:** Read only the files listed. Do not animate anything yet.

## Goal

Extract the selection type into a shared model, then mark every legal destination in the view model so the board can give VoiceOver a destination hint.

**Highlight rule:** only the currently selected card shows the gold ring. Destinations show no ring, whether the move to them is legal or illegal. `validDestination` drives accessibility hints only; it never draws a border or overlay.

## Read first

- `src/presentation/hooks/use-game.ts`
- `src/presentation/selectors/game-view-model.ts`
- `src/presentation/components/tableau-column-view.tsx`
- `src/presentation/components/foundation-slot-view.tsx`
- `src/presentation/components/word-card-view.tsx`
- `src/presentation/components/category-card-view.tsx`
- `src/domain/services/move-validator.ts` (only the last 30 lines)
- `tests/unit/presentation/game-view-model.test.ts` (first 60 lines)
- `tests/fixtures/engine.ts` (`createFixture` and the ID helpers)

Do **not** read `use-game.ts` history, the domain reducer, or other work packages.

## Step 0 — Extract the selection model

Create `src/presentation/models/selection.ts`:

```ts
import type { GameState } from '@/domain/models/game-state';
import type { CardId } from '@/domain/value-objects/card-id';

export type Selection =
  | { readonly kind: 'tableau'; readonly cardId: CardId; readonly columnIndex: number }
  | { readonly kind: 'waste'; readonly cardId: CardId };

export function locateSelection(state: GameState, cardId: CardId): Selection | null {
  const topWaste = state.wastePile[state.wastePile.length - 1];
  if (topWaste === cardId) {
    return { kind: 'waste', cardId };
  }

  for (let columnIndex = 0; columnIndex < state.tableau.length; columnIndex += 1) {
    if (state.tableau[columnIndex].includes(cardId)) {
      return { kind: 'tableau', cardId, columnIndex };
    }
  }

  return null;
}
```

Then replace the local `Selection` type in `use-game.ts` with an import from `../models/selection`, and use `locateSelection` instead of the local `locateCard`.

Run the existing suite before adding new behavior:

```bash
npx jest tests/components/phase-7/selection.test.tsx
```

It must stay green. This is a refactor, not a feature.

## TDD loop

Test file: `tests/unit/presentation/game-view-model.test.ts` for the selector, then `tests/components/phase-8/destinations.test.tsx` for the components.

### Test 1 — locating a tableau card

1. Create the selector test file if needed. Use `createFixture`:

   ```ts
   const { level, state } = createFixture({
     categories: [
       { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
       { id: 'trees', name: 'Trees', words: ['Oak'] },
     ],
     tableau: [
       [wordCardId('flowers', 'Rose'), categoryCardId('flowers')],
       [wordCardId('flowers', 'Tulip')],
       [],
     ],
     drawPile: [wordCardId('trees', 'Oak')],
   });
   ```

   The level validator rejects an empty draw pile, so keep one card there even when the test never draws.

2. Assert:

   ```ts
   expect(locateSelection(state, cardId(categoryCardId('flowers')))).toEqual({
     kind: 'tableau',
     cardId: cardId(categoryCardId('flowers')),
     columnIndex: 0,
   });
   ```

3. Run the targeted test. Expected red: module `selection` does not exist.
4. Create the model file. Rerun until green.

### Test 2 — locating the top waste card

1. Draw once through the reducer, then locate the top waste card.
2. Assert `{ kind: 'waste', cardId }`.
3. Run targeted. Rerun until green.

### Test 3 — an older waste card is not selectable

1. Draw twice.
2. Locate the first drawn card.
3. Assert `null`.
4. Run targeted. Rerun until green.

### Test 4 — a card outside the play area returns null

1. Locate a category card that is active in a foundation slot, or any unknown ID.
2. Assert `null`.
3. Run targeted. Rerun until green.

### Test 5 — a matching tableau column is a valid destination

1. Use the fixture from Test 1.
2. Select `category-flowers` in column 0:

   ```ts
   const selection: Selection = {
     kind: 'tableau',
     cardId: cardId(categoryCardId('flowers')),
     columnIndex: 0,
   };
   const viewModel = selectGameViewModel(state, level, { selection });
   ```

3. Assert `viewModel.tableauColumns[1].validDestination` is `true`.
4. Assert `viewModel.tableauColumns[0].validDestination` is `false` (same column).
5. Run:

   ```bash
   npx jest tests/unit/presentation/game-view-model.test.ts -t "matching tableau column"
   ```

6. Expected red: `validDestination` does not exist.
7. Implement the selector changes below. Rerun until green.

### Test 6 — an empty column is a valid destination

1. With the same selection, assert `viewModel.tableauColumns[2].validDestination` is `true`.
2. Run targeted. Rerun until green.

### Test 7 — no selection means no destinations

1. Call `selectGameViewModel(state, level)` with no options.
2. Assert every column and slot has `validDestination === false`.
3. Run targeted. Rerun until green.

### Test 8 — a selected category card can activate an empty slot

1. Use:

   ```ts
   const { level, state } = createFixture({
     categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] }],
     tableau: [[categoryCardId('flowers')], [wordCardId('flowers', 'Tulip')]],
     drawPile: [wordCardId('flowers', 'Rose')],
   });
   ```

2. Select `category-flowers` in column 0.
3. Assert `viewModel.foundationSlots[0].validDestination` is `true`.
4. Run targeted. Rerun until green.

### Test 9 — a selected word can join an active slot

1. Activate Flowers in slot 0 with the reducer.
2. Select `word-flowers-tulip` in column 1.
3. Assert `viewModel.foundationSlots[0].validDestination` is `true`.
4. Run targeted. Rerun until green.

### Test 10 — out of moves disables destinations

1. Build an `OUT_OF_MOVES` state:

   ```ts
   const outOfMoves: GameState = {
     ...state,
     status: GAME_STATUS.OUT_OF_MOVES,
     movesRemaining: 0,
   };
   ```

2. Pass a valid selection.
3. Assert every `validDestination` is `false`.
4. Run targeted. Rerun until green.

### Test 11 — a valid tableau column shows no ring

1. Create `tests/components/phase-8/destinations.test.tsx`.
2. Render `TableauColumnView` with a column whose `validDestination` is `true`, once with cards and once empty.
3. Assert `screen.queryByTestId('tableau-destination-1')` is `null` in both cases.
4. Render a column whose `validDestination` is `false` and assert the same.
5. Run targeted. Rerun until green.

### Test 12 — a valid foundation slot shows no ring

1. Render `FoundationSlotView` with `slot.validDestination` true, once empty and once active.
2. Assert `screen.queryByTestId('foundation-destination-0')` is `null` in both cases.
3. Run targeted. Rerun until green.

### Test 13 — the selected card is raised and ringed

1. Render `WordCardView` with `selected`.
2. Assert:

   ```ts
   expect(screen.getByTestId('card')).toHaveStyle({
     borderColor: colors.gold,
     transform: [{ scale: 1.04 }],
   });
   ```

3. Run targeted. Add the selected transform. Rerun until green.

## Implementation

### Selector

Add imports:

```ts
import type { GameAction } from '@/domain/models/game-action';
import { isGameActionValid } from '@/domain/services/move-validator';
import type { Selection } from '../models/selection';
import { locateSelection } from '../models/selection';
```

Add to the view-model types:

```ts
export type TableauColumnViewModel = {
  // existing fields
  readonly validDestination: boolean;
};

export type FoundationSlotViewModel = {
  // existing fields
  readonly validDestination: boolean;
};
```

Extend the options:

```ts
export type SelectGameViewOptions = {
  /** Phase 7 compatibility; prefer `selection`. */
  readonly selectedCardId?: CardId | null;
  readonly selection?: Selection | null;
};
```

Add module helpers:

```ts
type Destination =
  | { readonly kind: 'tableau'; readonly columnIndex: number }
  | { readonly kind: 'foundation'; readonly slotIndex: number };

function destinationAction(
  state: GameState,
  selection: Selection,
  destination: Destination,
): GameAction | null {
  if (destination.kind === 'tableau') {
    if (selection.kind === 'tableau') {
      if (selection.columnIndex === destination.columnIndex) {
        return null;
      }

      return {
        type: 'MOVE_TABLEAU_STACK',
        fromColumnIndex: selection.columnIndex,
        cardId: selection.cardId,
        toColumnIndex: destination.columnIndex,
      };
    }

    return { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: destination.columnIndex };
  }

  const card = state.cards[selection.cardId];
  if (!card) {
    return null;
  }

  return card.type === 'category'
    ? { type: 'ACTIVATE_CATEGORY', cardId: selection.cardId, slotIndex: destination.slotIndex }
    : { type: 'ASSIGN_WORD', cardId: selection.cardId, slotIndex: destination.slotIndex };
}

function isValidDestination(
  state: GameState,
  selection: Selection | null,
  destination: Destination,
): boolean {
  if (selection === null) {
    return false;
  }

  const action = destinationAction(state, selection, destination);
  return action !== null && isGameActionValid(state, action);
}
```

In `selectGameViewModel`:

```ts
const selection =
  options.selection ??
  (options.selectedCardId ? locateSelection(state, options.selectedCardId) : null);
const selectedCardId = selection?.cardId ?? options.selectedCardId ?? null;
```

Add `validDestination` to each tableau column:

```ts
validDestination: isValidDestination(state, selection, { kind: 'tableau', columnIndex }),
```

Change `selectFoundationSlot` to take a fourth argument and pass `selection` from `selectGameViewModel`:

```ts
function selectFoundationSlot(
  state: GameState,
  slotIndex: number,
  selectedCardId: CardId | null,
  selection: Selection | null,
): FoundationSlotViewModel {
```

Then add to its return value:

```ts
validDestination: isValidDestination(state, selection, { kind: 'foundation', slotIndex }),
```

### Tableau column and foundation slot

Do not render a ring, border, or overlay for `validDestination`. Use the flag only for the accessibility hint:

```tsx
accessibilityHint={column.validDestination ? strings.game.destinationHint : undefined}
```

Apply the same hint to the empty-column `Pressable` and to each card in the column. In `FoundationSlotView`, use `strings.game.destinationHint` when `slot.validDestination` is true, otherwise `strings.game.activateCategoryHint` for an empty slot.

### Selected card

In `WordCardView` and `CategoryCardView`, add to the inline style:

```ts
zIndex: selected ? 1 : 0,
transform: selected ? [{ scale: 1.04 }] : undefined,
```

The selected card keeps its gold border (`borderColor: colors.gold`, `borderWidth: 3`). This is the only gold ring on the board.

Do not animate the scale in this package.

## Do not

- Do not add animations or haptics.
- Do not change the domain validator.
- Do not draw a ring, border, or overlay on any destination column or slot, legal or illegal. Only the selected card is ringed.
- Do not pre-check category matching in the component. The selector uses `isGameActionValid`; the component only reads `validDestination` for its accessibility hint.
- Do not mark the selected card's own column as a destination.
- Do not mark mismatched word slots as invalid. An incorrect association is a legal attempt.

## Done when

```bash
npx jest tests/unit/presentation/game-view-model.test.ts
npx jest tests/components/phase-8/destinations.test.tsx
npm test
npm run typecheck
npm run lint
```

All pass.
