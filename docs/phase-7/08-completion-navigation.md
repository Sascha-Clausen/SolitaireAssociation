# WP 8 — Completion, Next Level, and Progress Refresh

**Context budget:** Read only the files listed. Do not touch restart confirmation.

## Goal

Show the completion overlay, offer the next level only when one exists, navigate with `router.replace`, and refresh level-select progress on return.

## Read first

- `src/presentation/hooks/use-game.ts` (after WP 7)
- `src/presentation/screens/game-screen.tsx`
- `src/presentation/components/level-completed-overlay.tsx`
- `src/app/game/[levelId].tsx`
- `src/app/index.tsx`
- `src/presentation/hooks/use-level-select.ts`
- `tests/fixtures/shipped-level-solutions.ts`

## TDD loop

Test file: `tests/components/phase-7/completion-navigation.test.tsx`.

### Test 1 — next level ID is computed

1. Render `useGame('level-001')` with a services helper containing `level-001` and `level-002`.
2. Wait for ready.
3. Assert `nextLevelId === 'level-002'`.
4. Run:
   ```bash
   npx jest tests/components/phase-7/completion-navigation.test.tsx -t "next level ID is computed"
   ```
5. Expected red: `nextLevelId` does not exist.
6. Implement the summary lookup in the load effect.
7. Rerun until green.

### Test 2 — last level has no next

1. Use only `level-001` in the level repository.
2. Assert `nextLevelId === null`.
3. Run targeted.
4. Rerun until green.

### Test 3 — level listing failure does not fail the game

1. Use a level repository whose `list()` throws.
2. Load the game.
3. Assert `phase === 'ready'` and `nextLevelId === null`.
4. Run targeted. Catch the list error separately.
5. Rerun until green.

### Test 4 — completion overlay offers next level

1. Use a completed state from `buildShippedLevelSolution(level).finalState`.
2. Render `GameScreen` with `onNextLevel` and a level repository containing a next level.
3. Press `completion-next-button`.
4. Assert `onNextLevel` was called with the next level ID.
5. Run targeted. Add the `nextLevelId` prop wiring.
6. Rerun until green.

### Test 5 — no next button on the last level

1. Render `GameScreen` for the last level with a completed state.
2. Assert `completion-next-button` is absent.
3. Run targeted.
4. Rerun until green.

### Test 6 — replay and level select callbacks

1. Press `completion-replay-button`; assert the level restarts.
2. Press `completion-levels-button`; assert `onExit`/`onLevelSelect` is called.
3. Run targeted.
4. Rerun until green.

## Implementation

### `useGame`

Add state:

```ts
const [nextLevelId, setNextLevelId] = useState<string | null>(null);
```

After a successful `session.load`, compute:

```ts
try {
  const summaries = await services.levels.list();
  if (!cancelled) {
    const index = summaries.findIndex((summary) => summary.id === levelId);
    setNextLevelId(index >= 0 ? (summaries[index + 1]?.id ?? null) : null);
  }
} catch {
  if (!cancelled) {
    setNextLevelId(null);
  }
}
```

Reset `nextLevelId` to `null` in `reload` and at the start of the load effect.

Add to `UseGameResult`:

```ts
readonly nextLevelId: string | null;
```

### `GameScreen`

Change the prop type:

```ts
readonly onNextLevel?: (nextLevelId: string) => void;
```

Add:

```ts
const handleNextLevel = () => {
  if (nextLevelId !== null) {
    onNextLevel?.(nextLevelId);
  }
};
```

Pass to `GameView`:

```tsx
hasNextLevel={nextLevelId !== null}
onNextLevel={handleNextLevel}
```

### Route

In `src/app/game/[levelId].tsx`:

```tsx
<GameScreen
  levelId={levelId}
  onExit={exitToLevels}
  onNextLevel={(nextLevelId) =>
    router.replace({ pathname: '/game/[levelId]', params: { levelId: nextLevelId } })
  }
/>
```

### Level-select refresh

In `src/app/index.tsx`:

```tsx
import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';

const focusedOnce = useRef(false);

useFocusEffect(
  useCallback(() => {
    if (focusedOnce.current) {
      reload();
    } else {
      focusedOnce.current = true;
    }
  }, [reload]),
);
```

Do not trigger a duplicate initial load.

## Do not

- Do not use `router.push` for the next level.
- Do not add a new route.
- Do not refresh progress by polling.
- Do not change progress persistence; the application layer already saves it.

## Done when

```bash
npx jest tests/components/phase-7/completion-navigation.test.tsx
npm test
npm run typecheck
npm run lint
```

All pass.
