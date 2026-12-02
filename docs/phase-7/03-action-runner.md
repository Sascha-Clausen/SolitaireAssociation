# WP 3 — Action Runner, Feedback, Draw/Recycle, Grant, Restart

**Context budget:** Read only the files listed. Do not add tableau or foundation moves yet.

## Goal

Add one safe operation path for all session calls, with a busy guard and feedback. Wire draw, recycle, +5 moves, and restart.

## Read first

- `src/presentation/hooks/use-game.ts` (current state after WP 2)
- `src/application/game-session-types.ts`
- `src/domain/models/game-action.ts` (outcomes and rejection codes)
- `src/presentation/components/feedback-banner.tsx` (type only)
- `src/presentation/strings.ts` (`feedback` section)
- `tests/components/phase-7/test-services.tsx`

Do **not** read `game-screen.tsx` yet.

## TDD loop

Test file: `tests/components/phase-7/action-runner.test.tsx`.

### Test 1 — draw dispatches and updates state

1. Load a level with a non-empty draw pile.
2. Call `act(() => result.current.draw())`.
3. `await waitFor` until `movesRemaining` is one lower.
4. Assert the waste pile grew by one.
5. Run:
   ```bash
   npx jest tests/components/phase-7/action-runner.test.tsx -t "draw dispatches and updates state"
   ```
6. Expected red: `draw` does not exist.
7. Implement the operation runner and `draw`.
8. Rerun until green.

### Test 2 — draw clears selection

1. Select a card.
2. Draw.
3. Assert `selectedCardId === null`.
4. Run targeted. Clear selection in the runner's `finally`.
5. Rerun until green.

### Test 3 — recycle dispatches

1. Use a fixture with an empty draw pile and non-empty waste pile, or draw until the draw pile is empty.
2. Call `recycle()`.
3. Assert the draw pile grew, the waste pile is empty, and moves dropped by one.
4. Run targeted. Implement `recycle`.
5. Rerun until green.

### Test 4 — busy guard ignores a second action

1. Use a fake session whose `dispatch` returns a promise you control.
2. Call `draw()` twice before resolving the first promise.
3. Assert `dispatch` was called once and `busy` became `true` then `false`.
4. Run targeted. Implement `busyRef`.
5. Rerun until green.

### Test 5 — rejection feedback

1. Call `draw()` on a level with an empty draw pile.
2. Assert `feedback?.message` is `That move is not allowed.`
3. Run targeted. Implement the feedback resolver for move rejections.
4. Rerun until green.

### Test 6 — status rejections stay silent

1. Set the session state to `OUT_OF_MOVES` through the fake session.
2. Attempt `draw()`.
3. Assert `feedback` is `null`.
4. Run targeted. Implement the status-rejection filter.
5. Rerun until green.

### Test 7 — grant adds five moves

1. Build a one-move level with `createLevelFromSpec({ moves: 1, ... })`.
2. Load it, then draw once to reach `OUT_OF_MOVES` with zero moves.
3. Call `grantMoves()`.
4. Assert moves are 5, status is `PLAYING`, and feedback is `+5 moves added.`
5. Run targeted. Implement `grantMoves`.
6. Rerun until green.

### Test 8 — restart resets and clears selection

1. Change the board (draw once), select a card, then `await result.current.restart()`.
2. Assert the initial move count is restored and `selectedCardId` is `null`.
3. Run targeted. Update the existing `restart` to use the busy guard and clear selection.
4. Rerun until green.

## Implementation

Add imports:

```ts
import type { GameSession } from '@/application/game-session';
import type { GameSessionActionResult } from '@/application/game-session-types';
import type { ActionRejectionCode, GameAction } from '@/domain/models/game-action';
import type { FeedbackViewModel } from '../components/feedback-banner';
import { strings } from '../strings';
```

Add state:

```ts
const [feedback, setFeedback] = useState<FeedbackViewModel | null>(null);
const [busy, setBusy] = useState(false);
const busyRef = useRef(false);
```

Add the feedback filter and resolver at module scope:

```ts
const MOVE_REJECTION_CODES: ReadonlySet<ActionRejectionCode> = new Set([
  'COLUMN_NOT_FOUND',
  'CARD_UNKNOWN',
  'CARD_NOT_IN_COLUMN',
  'CARD_NOT_FACE_UP',
  'STACK_HAS_FACE_DOWN_CARD',
  'STACK_MIXED_CATEGORIES',
  'SAME_COLUMN',
  'DESTINATION_TOP_FACE_DOWN',
  'DESTINATION_CATEGORY_MISMATCH',
  'DRAW_PILE_EMPTY',
  'DRAW_PILE_NOT_EMPTY',
  'WASTE_PILE_EMPTY',
  'CARD_NOT_ACCESSIBLE',
  'CARD_NOT_CATEGORY',
  'CARD_NOT_WORD',
  'SLOT_NOT_FOUND',
  'SLOT_OCCUPIED',
  'SLOT_EMPTY',
  'CATEGORY_ALREADY_COMPLETED',
  'CATEGORY_ALREADY_FULL',
]);

function toFeedback(result: GameSessionActionResult): FeedbackViewModel | null {
  if (result.rejection !== null) {
    return MOVE_REJECTION_CODES.has(result.rejection.code)
      ? { message: strings.feedback.invalidMove, tone: 'info' }
      : null;
  }

  const outcome = result.outcome;
  if (outcome === null) {
    return null;
  }

  if (outcome.kind === 'INCORRECT_ASSOCIATION') {
    const word = result.state.cards[outcome.cardId];
    const category = result.state.categories.find(
      (candidate) => candidate.id === outcome.slotCategoryId,
    );

    return {
      message: strings.feedback.incorrectAssociation(
        word?.type === 'word' ? word.text : 'That word',
        category?.name ?? 'that category',
      ),
      tone: 'error',
    };
  }

  if (outcome.kind === 'CATEGORY_COMPLETED') {
    const category = result.state.categories.find(
      (candidate) => candidate.id === outcome.categoryId,
    );

    return {
      message: strings.feedback.categoryCompleted(category?.name ?? 'Category'),
      tone: 'success',
    };
  }

  if (outcome.kind === 'MOVES_GRANTED') {
    return { message: strings.feedback.movesGranted(outcome.amount), tone: 'info' };
  }

  return null;
}
```

Add the operation runner inside the hook:

```ts
const runOperation = useCallback(
  async (operation: (session: GameSession) => Promise<GameSessionActionResult>) => {
    const session = sessionRef.current;
    if (!session || busyRef.current) {
      return;
    }

    busyRef.current = true;
    setBusy(true);
    setFeedback(null);

    try {
      const result = await operation(session);
      setLoaded((current) => (current === null ? null : { ...current, state: result.state }));
      setFeedback(toFeedback(result));
    } catch (cause: unknown) {
      setError(toError(cause));
    } finally {
      busyRef.current = false;
      setBusy(false);
      setSelectionBoth(null);
    }
  },
  [setSelectionBoth],
);

const runAction = useCallback(
  (action: GameAction) => {
    void runOperation((session) => session.dispatch(action));
  },
  [runOperation],
);

const draw = useCallback(() => runAction({ type: 'DRAW_CARD' }), [runAction]);
const recycle = useCallback(() => runAction({ type: 'RECYCLE_WASTE' }), [runAction]);
const grantMoves = useCallback(() => {
  void runOperation((session) => session.grantAdditionalMoves(5));
}, [runOperation]);
```

Update `restart` to use `busyRef`, clear feedback, and clear selection in `finally`.

Add to `UseGameResult`:

```ts
readonly feedback: FeedbackViewModel | null;
readonly busy: boolean;
readonly draw: () => void;
readonly recycle: () => void;
readonly grantMoves: () => void;
```

In `GameScreen`, destructure `feedback`, `draw`, `recycle`, and `grantMoves` from `useGame`, then pass:

```tsx
feedback={feedback}
onDraw={draw}
onRecycle={recycle}
onGrantMoves={grantMoves}
```

Add the feedback auto-clear effect:

```ts
useEffect(() => {
  if (feedback === null) {
    return;
  }

  const timer = setTimeout(() => setFeedback(null), 2500);
  return () => clearTimeout(timer);
}, [feedback]);
```

## Do not

- Do not add tableau, waste, or foundation press handlers yet.
- Do not add AppState flush yet. That is WP 10.
- Do not show feedback for `OUT_OF_MOVES`, `LEVEL_COMPLETED`, or `NO_MOVES_REMAINING`.

## Done when

```bash
npx jest tests/components/phase-7/action-runner.test.tsx
npm test
npm run typecheck
npm run lint
```

All pass.
