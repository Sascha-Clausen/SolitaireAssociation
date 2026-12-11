# Guide 01 (C1): Align Custom `drawPileMin` Minimum to `5`

- **Priority:** Critical (eliminates silent rule contradiction)
- **Complexity:** Trivial (~1–2 hours)
- **Layers:** `domain`, `docs`
- **Dependencies:** None
- **Test commands:** `npm run test:domain`, `npm run test:presentation`

## Problem & Current State

- `src/domain/generation/custom-settings.ts:40` sets `CUSTOM_SETTING_RANGES.drawPileMin = { min: 0, max: 120, step: 5, start: 50 }`.
- `src/domain/services/level-validator.ts:148-152` unconditionally rejects `drawPile.length === 0` with `LEVEL_DRAW_PILE_EMPTY`.
- `src/domain/generation/generate-level.ts:169` validates every generated level via `validateLevelDefinition(level)` and fails with `LEVEL_INVALID` (a branch marked `/* istanbul ignore if */`).
- **Locked decision (#2):** Raise `drawPileMin.min` to `5` (matching `step: 5`), rather than relaxing `level-validator.ts`.

## Implementation Steps

1. **Update rule docs first:**
   - In `docs/generation.md` §2.1, update the `drawPileMin` row range from `0 to 120` to `5 to 120`.
   - In `docs/level-format.md` §5.1, confirm whether `"drawPile contains at least one card for shipped levels"` should drop `"for shipped levels"` (since every level — shipped and generated — now requires at least one draw-pile card). Update both `§4.1` and `§5.1` if so.
2. **Update tests (Red):**
   - Inspect `tests/domain/generation/custom-settings.test.ts` and `tests/presentation/selectors/custom-settings-view-model.test.ts` (and `tests/infrastructure/repositories/async-storage-custom-settings-repository.test.ts` if any fixture sets `drawPileMin: 0`).
   - Update assertions so `drawPileMin: 0` is rejected by `isValidCustomSettings`, `drawPileMin: 5` is the minimum accepted value, and `stepCustomSetting` clamps at `5` (with `canDecrement: false` at `5`).
3. **Update code (Green):**
   - In `src/domain/generation/custom-settings.ts`, change:
     ```ts
     drawPileMin: { min: 5, max: 120, step: 5, start: 50 },
     ```
   - Note backward compatibility: `AsyncStorageCustomSettingsRepository.load()` validates stored settings with `isValidCustomSettings(data)` and falls back to `DEFAULT_CUSTOM_SETTINGS` when invalid (`docs/level-format.md` §10). A previously saved `drawPileMin: 0` cleanly resets to defaults without crashing.

## Files to Modify

- `docs/generation.md` (§2.1 table)
- `docs/level-format.md` (§4.1 and §5.1, optional tightening)
- `src/domain/generation/custom-settings.ts`
- `tests/domain/generation/custom-settings.test.ts`
- `tests/presentation/selectors/custom-settings-view-model.test.ts`
- Any test fixture in `tests/` using `drawPileMin: 0` (verify via grep)

## Verification & Acceptance Criteria

- [ ] `grep` across `src/` and `tests/` confirms no remaining assumption that `drawPileMin` can be `0`.
- [ ] `npm run test:domain` passes (including `tests/architecture/docs.test.ts`).
- [ ] `npm run test:presentation` and `npm run test:infrastructure` pass.
- [ ] `npm test`, `npm run typecheck`, `npm run lint` pass.
- [ ] **Android Expo Go check (Custom screen):** Step "Minimum draw pile" down; verify `−` disables at `5` and generating with `5` succeeds.
