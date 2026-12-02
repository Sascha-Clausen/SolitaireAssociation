# WP 2 — Selection State

**Context budget:** Read only the files listed. Do not add dispatch, moves, or feedback yet.

## Goal

Let `useGame` select and deselect a face-up card, highlight it in the view model, and reset selection on load/reload.

## Read first

- `src/presentation/hooks/use-game.ts`
- `src/presentation/selectors/game-view-model.ts` (only `SelectGameViewOptions` and the `selected` field)
- `tests/components/hooks.test.tsx` (only the `useGame` describe block)
- `tests/fakes/in-memory-repositories.ts`
- `tests/components/test-utils.tsx`

Do **not** read `game-view.tsx`, `game-screen.tsx`, or the domain reducer.

## Create a small shared test helper first

Create `tests/components/phase-7/test-services.tsx`:

```tsx
import type { ReactNode } from 'react';
import { createGameSession } from '@/application/game-session';
import type { AppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/infrastructure/services/services-provider';
import type { LevelDefinition } from '@/domain/models/level-definition';
import {
  InMemoryGameRepository,
  InMemoryLevelRepository,
  InMemoryProgressRepository,
} from '../../fakes/in-memory-repositories';

export function makeServices(
  levels: readonly LevelDefinition[],
  saved: unknown = null,
): AppServices {
  const levelRepository = new InMemoryLevelRepository(levels);
  const games = new InMemoryGameRepository(saved);
  const progress = new InMemoryProgressRepository();

  return {
    levels: levelRepository,
    games,
    progress,
    createSession: () => createGameSession({ levels: levelRepository, games, progress }),
  };
}

export function makeWrapper(services: AppServices) {
  return function Wrapper({ children }: { readonly children: ReactNode }) {
    return <ServicesProvider services={services}>{children}</ServicesProvider>;
  };
}
```

Keep this helper small. Later work packages will add more helpers to their own test files.

## TDD loop

Test file: `tests/components/phase-7/selection.test.tsx`.

Use `renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) })`.

Use `createValidLevel()` from `tests/fixtures/levels.ts` or `createEngineFixture()` from `tests/fixtures/engine.ts`.

### Test 1 — selects a face-up tableau card

1. Wait for `phase === 'ready'`.
2. Find a face-up card from `result.current.state`.
3. Call `act(() => result.current.pressCard(cardId))`.
4. Assert `result.current.selectedCardId === cardId`.
5. Assert the matching view-model card has `selected === true`.
6. Run:
   ```bash
   npx jest tests/components/phase-7/selection.test.tsx -t "selects a face-up tableau card"
   ```
7. Expected red: `pressCard` does not exist.
8. Implement selection state and a selection-only `pressCard`.
9. Rerun until green.

### Test 2 — tapping the selected card deselects it

1. Select the same card twice.
2. Assert `selectedCardId` is `null` and no card is selected.
3. Run targeted. Implement the toggle.
4. Rerun until green.

### Test 3 — face-down cards cannot be selected

1. Pick a face-down card from the initial state.
2. Call `pressCard` with it.
3. Assert `selectedCardId` stays `null`.
4. Run targeted. Implement the face-up guard.
5. Rerun until green.

### Test 4 — reload clears selection

1. Select a card.
2. Call `act(() => result.current.reload())`.
3. Wait for ready.
4. Assert `selectedCardId` is `null`.
5. Run targeted. Clear selection in `reload`.
6. Rerun until green.

## Implementation

Add to `use-game.ts`:

```ts
type Selection =
  | { readonly kind: 'tableau'; readonly cardId: CardId; readonly columnIndex: number }
  | { readonly kind: 'waste'; readonly cardId: CardId };
```

Module helpers:

```ts
function locateCard(state: GameState, cardId: CardId): Selection | null {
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

Inside the hook:

```ts
const [selection, setSelection] = useState<Selection | null>(null);
const selectionRef = useRef<Selection | null>(null);

const setSelectionBoth = useCallback((next: Selection | null) => {
  selectionRef.current = next;
  setSelection(next);
}, []);
```

`pressCard` for this package only:

```ts
const pressCard = useCallback(
  (cardId: CardId) => {
    const session = sessionRef.current;
    if (!session) {
      return;
    }

    const state = session.getState();
    const card = state.cards[cardId];
    if (!card || !card.faceUp) {
      return;
    }

    const current = selectionRef.current;
    if (current === null) {
      const located = locateCard(state, cardId);
      if (located !== null) {
        setSelectionBoth(located);
      }
      return;
    }

    if (current.cardId === cardId) {
      setSelectionBoth(null);
    }
  },
  [setSelectionBoth],
);
```

Update `UseGameResult` with:

```ts
readonly selectedCardId: CardId | null;
readonly pressCard: (cardId: CardId) => void;
```

Return `selectedCardId: selection?.cardId ?? null` and `pressCard`.

Pass selection to the selector:

```ts
selectGameViewModel(state, level, {
  selectedCardId: selection?.cardId ?? null,
});
```

Clear selection in `reload` and at the start of the load effect.

## Do not

- Do not dispatch actions yet.
- Do not add feedback or busy state.
- Do not change `GameState`.

## Done when

```bash
npx jest tests/components/phase-7/selection.test.tsx
npm test
npm run typecheck
npm run lint
```

All pass.
