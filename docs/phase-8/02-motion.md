# WP 2 — Reduced Motion and Card-Enter Animation

**Context budget:** Read only the files listed. Do not add the category celebration yet.

## Goal

Add one small motion primitive that fades and lifts a card when it mounts, and make it instant when the player has Reduce Motion enabled.

## Read first

- `src/presentation/components/tableau-column-view.tsx` (after WP 1)
- `src/presentation/components/waste-pile.tsx`
- `src/presentation/theme.ts` (`spacing`, `radii`)
- `src/presentation/components/game-view.tsx` (only the `Tableau` and `WastePile` usage)
- `tests/components/game-board-components.test.tsx` (only the `WastePile` describe)

Do **not** read the domain reducer or `use-game.ts`.

## TDD loop

Test file: `tests/components/phase-8/motion.test.tsx`.

Use `Animated` from `react-native` and `AccessibilityInfo` from `react-native`.

### Test 1 — CardEnter renders its children

1. Render:

   ```tsx
   await render(
     <CardEnter>
       <Text>Card</Text>
     </CardEnter>,
   );
   ```

2. Assert `screen.getByText('Card')` exists.
3. Run:

   ```bash
   npx jest tests/components/phase-8/motion.test.tsx -t "renders its children"
   ```

4. Expected red: `CardEnter` does not exist.
5. Create the component. Rerun until green.

### Test 2 — CardEnter starts a timing animation on mount

1. Spy:

   ```ts
   const timing = jest.spyOn(Animated, 'timing');
   ```

2. Render `CardEnter` with a child.
3. Assert `timing` was called once.
4. Restore the spy in `afterEach`.
5. Run targeted. Rerun until green.

### Test 3 — CardEnter can skip the animation

1. Render `CardEnter` with `animate={false}`.
2. Assert `Animated.timing` was not called.
3. Run targeted. Rerun until green.

### Test 4 — the reduced-motion hook reads the OS setting

1. Mock:

   ```ts
   jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
   jest
     .spyOn(AccessibilityInfo, 'addEventListener')
     .mockReturnValue({ remove: jest.fn() } as never);
   ```

2. Use `renderHook(() => useReducedMotion())`.
3. `await waitFor(() => expect(result.current).toBe(true))`.
4. Run targeted. Expected red: the hook does not exist.
5. Create the hook. Rerun until green.

### Test 5 — the reduced-motion hook reacts to changes

1. Capture the listener passed to `AccessibilityInfo.addEventListener`.
2. Render the hook.
3. `act(() => listener(true))`.
4. Assert the hook returns `true`.
5. Run targeted. Rerun until green.

### Test 6 — a tableau column animates every card

1. Build a `TableauColumnViewModel` with two cards.
2. Spy on `Animated.timing`.
3. Render `TableauColumnView`.
4. Assert `timing` was called twice.
5. Run targeted. Expected red: cards are not wrapped yet.
6. Wrap each `CardView` in `CardEnter`. Rerun until green.

### Test 7 — the waste pile animates only the top card

1. Build a `WastePileViewModel` with two cards; mark the last one `isTop: true`.
2. Spy on `Animated.timing`.
3. Render `WastePile`.
4. Assert `timing` was called once.
5. Run targeted. Wrap the card in `CardEnter` with `animate={card.isTop}`. Rerun until green.

## Implementation

### `src/presentation/hooks/use-reduced-motion.ts`

```ts
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Tracks the OS Reduce Motion setting. Animations should become instant when this is true.
 */
export function useReducedMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;

    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active && enabled) {
        setReduceMotion(true);
      }
    });

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion,
    );

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}
```

### `src/presentation/components/card-enter.tsx`

```tsx
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated } from 'react-native';
import { useReducedMotion } from '../hooks/use-reduced-motion';

export type CardEnterProps = {
  readonly children: ReactNode;
  readonly animate?: boolean;
  readonly testID?: string;
};

/**
 * A one-shot enter animation for a card. It fades in, lifts 8 pt, and settles from 96% scale.
 * When Reduce Motion is on, or `animate` is false, the final state is applied immediately.
 */
export function CardEnter({ children, animate = true, testID }: CardEnterProps) {
  const reduceMotion = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;
  const shouldAnimate = animate && !reduceMotion;

  useEffect(() => {
    if (!shouldAnimate) {
      progress.setValue(1);
      return;
    }

    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [progress, shouldAnimate]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] });

  return (
    <Animated.View
      testID={testID}
      style={{ opacity: progress, transform: [{ translateY }, { scale }] }}
    >
      {children}
    </Animated.View>
  );
}
```

### Tableau column

Wrap each card:

```tsx
<View key={card.id} style={{ marginTop: index === 0 ? 0 : -cardOffset(cardHeight, card.faceUp) }}>
  <CardEnter>
    <CardView
      card={card}
      width={cardWidth}
      height={cardHeight}
      onPress={onCardPress}
      testID={`tableau-card-${card.id}`}
    />
  </CardEnter>
</View>
```

### Waste pile

Wrap the card in the existing map:

```tsx
<CardEnter animate={card.isTop}>
  <CardView
    card={card}
    width={cardWidth}
    height={cardHeight}
    disabled={!card.isTop}
    onPress={card.isTop ? onCardPress : undefined}
    testID={`waste-card-${card.id}`}
  />
</CardEnter>
```

Do not animate the draw pile or the foundation chips.

## Test details

- `Animated.timing` is a function on the `Animated` object; `jest.spyOn(Animated, 'timing')` works.
- Restore spies in `afterEach` so later tests see the real implementation.
- The reduced-motion hook starts at `false`. Do not assert that it prevents the very first animation frame; test `animate={false}` for the deterministic path.
- The hook only calls `setState` when the OS value is `true`, so mounting with Reduce Motion off does not schedule an update outside `act`. When a test mocks it to `true`, use `await waitFor` for the state change.
- `renderHook` comes from `@testing-library/react-native`.

## Do not

- Do not add `react-native-reanimated` to the Jest setup.
- Do not animate layout properties such as `width` or `height` with the native driver.
- Do not animate every waste card on every draw. Only the top card mounts with `animate`.
- Do not add the category celebration here. That is WP 3.

## Done when

```bash
npx jest tests/components/phase-8/motion.test.tsx
npm test
npm run typecheck
npm run lint
```

All pass.
