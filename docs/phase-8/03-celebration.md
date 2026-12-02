# WP 3 — Category-Completion Celebration

**Context budget:** Read only the files listed. Do not touch restart or persistence.

## Goal

Show a short, non-blocking celebration when a category completes, driven by the existing `CATEGORY_COMPLETED` outcome.

## Read first

- `src/presentation/hooks/use-game.ts` (after WP 2; the `runOperation` function)
- `src/presentation/components/game-view.tsx`
- `src/presentation/screens/game-screen.tsx`
- `src/presentation/components/feedback-banner.tsx` (type pattern only)
- `src/presentation/theme.ts`
- `src/presentation/strings.ts` (`feedback` section)
- `src/presentation/hooks/use-reduced-motion.ts` (created in WP 2)
- `tests/components/phase-7/test-services.tsx`
- `tests/fixtures/engine.ts` (`createEngineFixture`)

Do **not** read the domain reducer.

## TDD loop

Test file: `tests/components/phase-8/celebration.test.tsx`.

Use `renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) })`.

### Test 1 — the component renders the category name

1. Render:

   ```tsx
   await render(<CategoryCelebration celebration={{ id: 1, categoryName: 'Flowers' }} />);
   ```

2. Assert `screen.getByTestId('category-celebration')` exists.
3. Assert `screen.getByText('Flowers')` exists.
4. Run:

   ```bash
   npx jest tests/components/phase-8/celebration.test.tsx -t "renders the category name"
   ```

5. Expected red: the component does not exist.
6. Create it. Rerun until green.

### Test 2 — the component renders nothing for null

1. Render `CategoryCelebration` with `celebration={null}`.
2. Assert `screen.queryByTestId('category-celebration')` is null.
3. Run targeted. Rerun until green.

### Test 3 — completing a category sets the celebration

1. Use `createEngineFixture()` and the services helper.
2. Wait for `phase === 'ready'`.
3. Run the Flowers line:

   ```ts
   await act(async () => result.current.pressCard(cardId(categoryCardId('flowers'))));
   await act(async () => result.current.pressFoundationSlot(0));
   await waitFor(() =>
     expect(result.current.state?.foundation[0].categoryCardId).toBe(
       cardId(categoryCardId('flowers')),
     ),
   );

   await act(async () => result.current.pressCard(cardId(wordCardId('flowers', 'Tulip'))));
   await act(async () => result.current.pressFoundationSlot(0));
   await waitFor(() =>
     expect(result.current.state?.foundation[0].assignedWordIds).toHaveLength(1),
   );

   await act(async () => result.current.draw());
   await waitFor(() => expect(result.current.state?.wastePile).toHaveLength(1));

   await act(async () => result.current.pressCard(cardId(wordCardId('flowers', 'Rose'))));
   await act(async () => result.current.pressFoundationSlot(0));
   ```

4. Assert `result.current.celebration?.categoryName === 'Flowers'`.
5. Run targeted. Expected red: `celebration` does not exist.
6. Implement the hook state and outcome detection. Rerun until green.

### Test 4 — the celebration auto-clears

1. Complete Flowers as in Test 3.
2. Spy on `setTimeout` before completing.
3. Find the call with a `1200` delay and invoke its callback inside `act`.
4. Assert `result.current.celebration` is `null`.
5. Run targeted. Add the auto-clear effect. Rerun until green.

### Test 5 — reload clears the celebration

1. Complete Flowers.
2. Call `act(() => result.current.reload())`.
3. Wait for `phase === 'ready'`.
4. Assert `celebration` is `null`.
5. Run targeted. Clear celebration in `reload`. Rerun until green.

### Test 6 — a level-completing category also celebrates

1. Complete every category through the hook, or use a fake session that returns a `CATEGORY_COMPLETED` outcome with `levelCompleted: true`.
2. Assert `celebration` was set before the completion overlay takes over.
3. Run targeted. Rerun until green.

## Implementation

### `src/presentation/components/category-celebration.tsx`

```tsx
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { useReducedMotion } from '../hooks/use-reduced-motion';
import { strings } from '../strings';
import { colors, radii, shadows, spacing } from '../theme';

export type CategoryCelebrationViewModel = {
  readonly id: number;
  readonly categoryName: string;
};

export type CategoryCelebrationProps = {
  readonly celebration: CategoryCelebrationViewModel | null;
};

/**
 * A short, non-blocking banner shown when a category completes. The hook clears the state after
 * 1.2 s; this component only runs the visual pulse.
 */
export function CategoryCelebration({ celebration }: CategoryCelebrationProps) {
  const reduceMotion = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (celebration === null) {
      return;
    }

    if (reduceMotion) {
      progress.setValue(1);
      return;
    }

    progress.setValue(0);
    Animated.sequence([
      Animated.timing(progress, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.delay(600),
      Animated.timing(progress, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start();
  }, [celebration, progress, reduceMotion]);

  if (celebration === null) {
    return null;
  }

  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });

  return (
    <Animated.View
      pointerEvents="none"
      testID="category-celebration"
      style={[styles.container, { opacity: progress, transform: [{ scale }] }]}
    >
      <Text style={styles.kicker}>{strings.feedback.categoryCompleteKicker}</Text>
      <Text style={styles.name}>{celebration.categoryName}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: '38%',
    left: spacing.xl,
    right: spacing.xl,
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: colors.gold,
    backgroundColor: 'rgba(21, 81, 51, 0.94)',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    ...shadows.floating,
  },
  kicker: {
    color: colors.gold,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  name: {
    color: colors.textOnDark,
    fontSize: 24,
    fontWeight: '800',
  },
});
```

Add to `strings.feedback`:

```ts
categoryCompleteKicker: 'Category complete',
```

### `useGame`

Add state and a ref:

```ts
const [celebration, setCelebration] = useState<CategoryCelebrationViewModel | null>(null);
const celebrationIdRef = useRef(0);
```

Inside `runOperation`, after the result arrives and before `setFeedback`:

```ts
const outcome = result.outcome;
if (outcome?.kind === 'CATEGORY_COMPLETED') {
  celebrationIdRef.current += 1;
  const categoryName =
    result.state.categories.find((category) => category.id === outcome.categoryId)?.name ??
    strings.game.categoryCard;

  setCelebration({ id: celebrationIdRef.current, categoryName });
}
```

Add the auto-clear effect:

```ts
useEffect(() => {
  if (celebration === null) {
    return;
  }

  const timer = setTimeout(() => setCelebration(null), 1200);
  return () => clearTimeout(timer);
}, [celebration]);
```

Clear `celebration` in `reload`, at the start of the load effect, and in `restart`.

Add to `UseGameResult`:

```ts
readonly celebration: CategoryCelebrationViewModel | null;
```

Return it from the hook.

### `GameView`

Add the prop:

```ts
readonly celebration?: CategoryCelebrationViewModel | null;
```

Render it before the modals and overlays so a completion overlay stays on top:

```tsx
<CategoryCelebration key={celebration?.id ?? 'none'} celebration={celebration ?? null} />
```

### `GameScreen`

Destructure `celebration` from `useGame` and pass it to `GameView`.

## Do not

- Do not add confetti, sound, or a full-screen blocking overlay.
- Do not animate the foundation slot itself.
- Do not set the celebration from `toFeedback`; `toFeedback` stays pure.
- Do not clear feedback early. The 2.5 s feedback timer is separate from the 1.2 s celebration.

## Done when

```bash
npx jest tests/components/phase-8/celebration.test.tsx
npm test
npm run typecheck
npm run lint
```

All pass.
