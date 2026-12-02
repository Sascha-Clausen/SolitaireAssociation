# WP 10 — Autosave, AppState Flush, and Resume

**Context budget:** Read only the files listed. Do not touch navigation.

## Goal

Prove that applied actions save, rejected actions do not, backgrounding flushes, and a remounted game resumes.

## Read first

- `src/presentation/hooks/use-game.ts` (after WP 9)
- `src/presentation/screens/game-screen.tsx`
- `src/application/game-session.ts` (`flush`)
- `tests/fakes/memory-storage.ts`
- `tests/components/phase-7/test-services.tsx`

## TDD loop

Test file: `tests/components/phase-7/persistence.test.tsx`.

### Test 1 — applied action saves

1. Build services with `InMemoryGameRepository`.
2. Render the hook or `GameScreen`.
3. Draw once.
4. Assert `games.saveCount` increased.
5. Run:
   ```bash
   npx jest tests/components/phase-7/persistence.test.tsx -t "applied action saves"
   ```
6. Expected green if WP 3 used `session.dispatch`. If red, fix the hook, not the repository.
7. Keep the test.

### Test 2 — rejected action does not save

1. Attempt an invalid action (for example, draw with an empty draw pile).
2. Assert `games.saveCount` did not change.
3. Run targeted.
4. Rerun until green.

### Test 3 — AppState background flushes

1. Use a fake session with a `flush` spy.
2. Spy on `AppState.addEventListener` and capture the handler.
3. Invoke the handler with `'background'`.
4. Assert `flush` was called.
5. Run targeted. Add the AppState effect.
6. Rerun until green.

### Test 4 — listener cleanup

1. Unmount the hook.
2. Assert the captured subscription's `remove` was called.
3. Run targeted.
4. Rerun until green.

### Test 5 — active state does not flush

1. Invoke the captured handler with `'active'`.
2. Assert `flush` was not called.
3. Run targeted.
4. Rerun until green.

### Test 6 — resume after remount

1. Create services with `createAppServices({ storage: new MemoryStorage() })`.
2. Render `GameScreen`, draw once, and record the reduced move count.
3. Unmount.
4. Render `GameScreen` again with the same services.
5. Assert the reduced move count and waste pile are restored.
6. Run targeted.
7. Rerun until green.

## Implementation

Add the AppState effect to `useGame` now:

```ts
useEffect(() => {
  const subscription = AppState.addEventListener('change', (nextState) => {
    if (nextState === 'active') {
      return;
    }

    const session = sessionRef.current;
    if (!session || busyRef.current) {
      return;
    }

    void session.flush().catch(() => undefined);
  });

  return () => subscription.remove();
}, []);
```

Import `AppState` from `react-native`.

Do not add a new save path. Autosave is already inside `applyGameAction`.

Treat the flush itself as a busy operation: set `busyRef`/`busy` around the awaited `flush()` and clear them in a `finally`. The busy checks above then prevent a flush from starting during a dispatch and a dispatch from starting during a flush, so two saves cannot race and an older state cannot overwrite a newer one. Skipping a flush while busy loses nothing, because the in-flight dispatch saves on completion.

## Test spy pattern

```ts
const remove = jest.fn();
const addListener = jest.spyOn(AppState, 'addEventListener').mockReturnValue({
  remove,
});

afterEach(() => {
  addListener.mockRestore();
});
```

## Do not

- Do not call `AsyncStorage` from presentation.
- Do not save on rejected actions.
- Do not flush while a dispatch is in flight.
- Do not remove the existing autosave in `applyGameAction`.

## Done when

```bash
npx jest tests/components/phase-7/persistence.test.tsx
npm test
npm run typecheck
npm run lint
```

All pass.
