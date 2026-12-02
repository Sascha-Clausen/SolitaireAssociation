# WP 1 — Application Session Flush

**Context budget:** Read only the files in "Read first". Do not open UI files.

## Goal

Add `GameSession.flush()` so presentation can request an immediate save without touching repositories.

Autosave after every applied action already exists. This adds the AppState background flush required by Phase 7.

## Read first

- `src/application/game-session.ts`
- `src/application/game-session-types.ts`
- `src/application/persistence.ts`
- `tests/fakes/in-memory-repositories.ts`
- `tests/unit/application/game-session.test.ts` (only the first `describe`)

Do **not** read the presentation layer in this package.

## TDD loop

Test file to create: `tests/unit/application/flush-game.test.ts`.

### Test 1 — saves the supplied state

1. Write a test that calls `flushGame({ games }, state)` with an `InMemoryGameRepository`.
2. Run:
   ```bash
   npx jest tests/unit/application/flush-game.test.ts -t "saves the supplied state"
   ```
3. Expected red: module `flush-game` does not exist.
4. Create `src/application/use-cases/flush-game.ts` with the code below.
5. Rerun until green.

### Test 2 — reports a save failure

1. Set `games.failSave = new Error('disk full')`.
2. Call `flushGame`.
3. Assert it resolves, `failures` has one entry, and `failures[0].operation` is `'saveGame'`.
4. Run the targeted test. Confirm red only if the failure is not reported yet.
5. Adjust the implementation minimally.
6. Rerun until green.

### Test 3 — session saves its current state

1. Add a test in `tests/unit/application/game-session.test.ts`:
   - create a session with fakes
   - `await session.load('level-...')`
   - `await session.flush()`
   - assert `games.saveCount` increased and the saved state is the loaded state.
2. Run:
   ```bash
   npx jest tests/unit/application/game-session.test.ts -t "flush"
   ```
3. Expected red: `session.flush` is not a function.
4. Add `flush` to the session type and factory.
5. Rerun until green.

### Test 4 — flush before load rejects

1. Create a session, call `await expect(session.flush()).rejects.toBeInstanceOf(GameSessionNotLoadedError)`.
2. Run targeted test.
3. Confirm red if `flush` does not use `requireState`.
4. Rerun until green.

## Implementation

Create `src/application/use-cases/flush-game.ts`:

```ts
import type { GameState } from '../../domain/models/game-state';
import type {
  GameSessionActionResult,
  PersistenceFailure,
  SessionLogger,
} from '../game-session-types';
import { saveGameState } from '../persistence';
import type { GameRepository } from '../ports/game-repository';

export type FlushGameDependencies = {
  readonly games: GameRepository;
  readonly logger?: SessionLogger;
};

/**
 * Saves the active state immediately. Used by the AppState background flush.
 */
export async function flushGame(
  dependencies: FlushGameDependencies,
  state: GameState,
): Promise<GameSessionActionResult> {
  const failure = await saveGameState(dependencies.games, state, dependencies.logger);
  const failures: PersistenceFailure[] = failure ? [failure] : [];

  return { state, outcome: null, rejection: null, failures };
}
```

Modify `src/application/game-session.ts`:

- Import `flushGame`.
- Add to the `GameSession` type:
  ```ts
  flush(): Promise<GameSessionActionResult>;
  ```
- Add:
  ```ts
  const flush = async (): Promise<GameSessionActionResult> =>
    flushGame(dependencies, requireState());
  ```
- Return `flush` from the factory.

Do not add a new result type.

## Pitfalls

- `flush` must be async because it awaits storage.
- Do not call `games.save` from presentation.
- Do not swallow the failure inside the session. Return it in `failures`.

## Done when

```bash
npx jest tests/unit/application/flush-game.test.ts
npx jest tests/unit/application/game-session.test.ts
npm run typecheck
npm run lint
```

All pass.
