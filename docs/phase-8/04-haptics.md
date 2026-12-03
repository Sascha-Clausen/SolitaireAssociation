# WP 4 — Optional Haptics

**Context budget:** Read only the files listed. Do not change animations or layout.

## Goal

Add light haptic feedback for selection, valid moves, invalid moves, and category completion. Haptics must never block or break gameplay.

Cue mapping: selection → `select` (selection tick), valid move → `move` (light impact, not on category completion), invalid move → `warning`, category completion → `success`.

## Read first

- `src/presentation/hooks/use-game.ts` (after WP 3; `pressCard`, `runOperation`, `MOVE_REJECTION_CODES`)
- `tests/setup.ts`
- `tests/components/phase-7/test-services.tsx`
- `tests/fixtures/engine.ts` (`createFixture`, `createEngineFixture`)

Do **not** read the domain reducer or the persistence layer.

## Install

Run:

```bash
npx expo install expo-haptics
```

Do not use `npm install`. Expo Go includes `expo-haptics`, so no development build is needed.

## TDD loop

Test files:

- `tests/unit/presentation/haptics.test.ts` for the wrapper.
- `tests/components/phase-8/haptics.test.tsx` for `useGame`.

### Test 1 — selection haptic

1. In `tests/unit/presentation/haptics.test.ts`, import `* as Haptics from 'expo-haptics'` and `{ haptics }`.
2. Call `haptics.select()`.
3. Assert `Haptics.selectionAsync` was called once.
4. Run:

   ```bash
   npx jest tests/unit/presentation/haptics.test.ts -t "selection haptic"
   ```

5. Expected red: the wrapper does not exist.
6. Create it. Rerun until green.

### Test 2 — success haptic

1. Call `haptics.success()`.
2. Assert `Haptics.notificationAsync` was called with `Haptics.NotificationFeedbackType.Success`.
3. Run targeted. Rerun until green.

### Test 3 — warning haptic

1. Call `haptics.warning()`.
2. Assert `Haptics.notificationAsync` was called with `Haptics.NotificationFeedbackType.Warning`.
3. Run targeted. Rerun until green.

### Test 4 — selecting a card fires the selection haptic

1. In `tests/components/phase-8/haptics.test.tsx`, mock the wrapper:

   ```ts
   jest.mock('@/presentation/haptics', () => ({
     haptics: { select: jest.fn(), move: jest.fn(), success: jest.fn(), warning: jest.fn() },
   }));
   ```

2. Render `useGame` with `createEngineFixture()`.
3. Press a face-up card.
4. Assert `haptics.select` was called once.
5. Run targeted. Expected red: `pressCard` does not call it.
6. Add the call. Rerun until green.

### Test 5 — deselecting does not fire the selection haptic

1. Select the same card twice.
2. Assert `haptics.select` was called once.
3. Run targeted. Rerun until green.

### Test 6 — an invalid move fires the warning haptic

1. Use a fixture whose draw pile holds one card, draw it, then draw again:

   ```ts
   const { level } = createFixture({
     categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] }],
     tableau: [[categoryCardId('flowers')], [wordCardId('flowers', 'Tulip')]],
     drawPile: [wordCardId('flowers', 'Rose')],
   });
   ```

   The level validator rejects an empty draw pile, so the second draw is what becomes invalid.

2. Render `useGame(level.id)`.
3. `await act(async () => result.current.draw())` and wait for one waste card.
4. `await act(async () => result.current.draw())` again.
5. Assert `haptics.warning` was called once.
6. Run targeted. Add the warning call. Rerun until green.

### Test 7 — a status rejection stays silent

1. Build a one-move level:

   ```ts
   const { level } = createFixture({
     moves: 1,
     categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] }],
     tableau: [[categoryCardId('flowers')], [wordCardId('flowers', 'Tulip')]],
     drawPile: [wordCardId('flowers', 'Rose')],
   });
   ```

2. Draw once to reach `OUT_OF_MOVES`, then draw again.
3. Assert `haptics.warning` was not called.
4. Run targeted. Filter status rejections with `MOVE_REJECTION_CODES`. Rerun until green.

### Test 8 — category completion fires the success haptic

1. Complete Flowers as in WP 3 Test 3.
2. Assert `haptics.success` was called once.
3. Run targeted. Add the success call. Rerun until green.

## Implementation

### `tests/setup.ts`

Add below the AsyncStorage mock:

```ts
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
}));
```

### `src/presentation/haptics.ts`

```ts
import * as Haptics from 'expo-haptics';

export type HapticsController = {
  readonly select: () => void;
  readonly move: () => void;
  readonly success: () => void;
  readonly warning: () => void;
};

function ignoreFailure(promise: Promise<void>): void {
  void promise.catch(() => undefined);
}

/**
 * Thin wrapper around Expo Haptics. Failures are ignored: haptics are optional polish and must
 * never interrupt a move.
 */
export const haptics: HapticsController = {
  select: () => ignoreFailure(Haptics.selectionAsync()),
  move: () => ignoreFailure(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  success: () =>
    ignoreFailure(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () =>
    ignoreFailure(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
```

### `useGame`

Import `haptics`.

In `pressCard`, when a new selection is set:

```ts
const located = locateSelection(state, cardId);
if (located !== null) {
  setSelectionBoth(located);
  haptics.select();
}
```

In `runOperation`, after `setFeedback(toFeedback(result))`:

```ts
if (
  (result.rejection !== null && MOVE_REJECTION_CODES.has(result.rejection.code)) ||
  result.outcome?.kind === 'INCORRECT_ASSOCIATION'
) {
  haptics.warning();
}

// `cardMove` is true only for card moves (tableau, waste, foundation), never for draws,
// recycles, or grants. Applied card moves fire `move`; category completion is excluded.
if (cardMove && result.rejection === null && result.outcome?.kind === 'APPLIED') {
  haptics.move();
}

if (result.outcome?.kind === 'CATEGORY_COMPLETED') {
  haptics.success();
}
```

Do not fire haptics for `OUT_OF_MOVES`, `LEVEL_COMPLETED` rejections, draws, recycles, or grants.

## Test details

- `expo-haptics` is mocked globally in `tests/setup.ts`, so the wrapper test can assert the mocked functions directly.
- In the hook test, `jest.mock('@/presentation/haptics')` replaces the wrapper. Cast the mocked methods with `as jest.Mock`.
- Reset mocks in `beforeEach` so call counts do not leak between tests.

## Do not

- Do not add a settings toggle or a haptics dependency beyond `expo-haptics`.
- Do not await haptics inside a move.
- Do not add sound effects. Sound remains deferred.
- Do not fire haptics when the app is not in the foreground.

## Done when

```bash
npx jest tests/unit/presentation/haptics.test.ts
npx jest tests/components/phase-8/haptics.test.tsx
npm test
npm run typecheck
npm run lint
```

All pass.
