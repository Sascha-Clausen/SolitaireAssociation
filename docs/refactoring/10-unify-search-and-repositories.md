# Guide 10 (M4): Unify Candidate Search & `AsyncStorage` Envelope Repository Factory

- **Priority:** Medium (eliminates ~200 LOC of duplicated orchestration and class boilerplate)
- **Complexity:** Medium (~0.5–1 day)
- **Layers:** `application`, `infrastructure`
- **Dependencies:** Recommended after [Guide 09](09-simplify-persistence-errors.md) (M3)
- **Test commands:** `npm run test:application`, `npm run test:infrastructure`

## Problem & Current State

1. **Duplicated generation search pipeline:** `src/application/use-cases/create-generated-game.ts` and `src/application/use-cases/create-custom-game.ts` duplicate:
   - reading the active save to compute `avoid` categories,
   - loading the word bank,
   - running the seed → `generateLevel` → `solveCandidate` → `timeIsUp()` / `candidateLimit` → `clock.yield()` loop,
   - selecting `bestCandidate` and saving `freshGeneratedGame(...)`.
2. **Repeated `AsyncStorage*Repository` class boilerplate:**
   - Five classes (`async-storage-game-repository.ts`, `async-storage-progress-repository.ts`, `async-storage-custom-settings-repository.ts`, `async-storage-options-repository.ts`, `async-storage-player-settings-repository.ts`) repeat identical constructor / `KeyValueStorage` / `encodeSaveEnvelope` / `decodeSaveEnvelope` scaffolding using OOP classes despite `ADR-0002` preferring pure functions and factories.
3. **Duplicated `PersistedStore<T>` interface definitions:**
   - `OptionsStore` (`src/application/options/options-store.ts:10-18`) and `PlayerSettingsStore` (`src/application/player-settings/player-settings-store.ts:10-18`) copy-paste the 4 methods of `PersistedStore<T>` instead of aliasing it.
4. **Minor redundant validation on shipped-level load:**
   - `AsyncStorageGameRepository.load()` validates `saved.state` against `saved.level`, and `load-level.ts:34` (`startShippedLevel`) validates `saved.state` against the shipped `level` again (keep `startShippedLevel`'s check because the shipped level file may differ from `saved.level`, or short-circuit only if needed — preserve safety first!).

## Target Design & Implementation Steps

### 1. Alias `OptionsStore` & `PlayerSettingsStore`
- In `src/application/options/options-store.ts`:
  ```ts
  export type OptionsStore = PersistedStore<AppOptions>;
  ```
- In `src/application/player-settings/player-settings-store.ts`:
  ```ts
  export type PlayerSettingsStore = PersistedStore<PlayerSettings>;
  ```

### 2. Extract Shared Candidate Search (`src/application/use-cases/search-candidates.ts`)
- Extract a focused helper:
  ```ts
  export type CandidateSearchOptions = {
    readonly mode: GeneratedMode;
    readonly wordBank: WordBank;
    readonly avoid: readonly string[];
    readonly config?: DifficultyConfig;
    readonly selection?: SelectionSettings;
    readonly timeLimitMs: number;
    readonly seedCap?: number;
    readonly onAttempt?: (report: AttemptReport) => void;
    readonly onFailure?: (reason: GenerationFailureReason) => void;
  };
  ```
- `create-generated-game.ts` calls `searchCandidates(...)` with `mode: difficulty`, `seedCap: seedsPerRequest ?? SEEDS_PER_REQUEST`, `timeLimitMs`, and throws `LevelGenerationFailedError` if `candidates.length === 0`.
- `create-custom-game.ts` saves settings first, calls `searchCandidates(...)` with `mode: 'custom'`, `config: customConfig(settings)`, `onAttempt` / `onFailure` feeding `tally`, and throws `CustomGenerationTimedOutError` if `candidates.length === 0`.
- Also share a tiny `loadAvoidCategories(dependencies)` helper for extracting `saved?.level.categories.map((c) => c.id) ?? []`.

### 3. Introduce Generic `createEnvelopeRepository<T>` Factory in `src/infrastructure/repositories/`
- Create `src/infrastructure/repositories/envelope-repository.ts`:
  ```ts
  export function createEnvelopeRepository<T>(options: {
    readonly storage?: KeyValueStorage;
    readonly key: string;
    readonly version: number;
    readonly decode: (data: unknown) => T | null;
  }): { load(): Promise<T | null>; save(value: T): Promise<void>; clear(): Promise<void> }
  ```
- Refactor the simple repositories (`options`, `player-settings`, `custom-settings`, `progress`, `game`) to delegate storage/envelope serialization to `createEnvelopeRepository` (keep existing exported class names or provide factory equivalents while keeping repository test compatibility — if keeping existing class names avoids rewriting all 5 infrastructure test files, thin wrappers or direct factory migration with updated tests are both clean; prefer direct factories only when tests are simple and small).

## Files to Create / Modify

- **Create:** `src/application/use-cases/search-candidates.ts`
- **Create:** `src/infrastructure/repositories/envelope-repository.ts`
- **Modify:** `src/application/options/options-store.ts`
- **Modify:** `src/application/player-settings/player-settings-store.ts`
- **Modify:** `src/application/use-cases/create-generated-game.ts`
- **Modify:** `src/application/use-cases/create-custom-game.ts`
- **Modify:** `src/infrastructure/repositories/async-storage-*.ts`
- **Tests:** `tests/application/use-cases/create-*.test.ts`, `tests/infrastructure/repositories/*.test.ts`

## Documentation Updates

- None required in rule docs (internal simplification; behavior and storage keys/envelopes stay identical).

## Verification & Acceptance Criteria

- [ ] Candidate search loop exists in one module (`search-candidates.ts`).
- [ ] All storage envelope keys, versions, and corrupt-save fallback behaviors remain 100% identical.
- [ ] `npm run test:application`, `npm run test:infrastructure`, `npm run test:generation`, `npm test`, `npm run test:coverage` pass.
