# Guide 04 (H2): Move Rejection Classification into Domain (`isRuleRejection`)

- **Priority:** High (prevents silent regressions for humans and AI coding agents)
- **Complexity:** Low (~1–2 hours)
- **Layers:** `domain`, `presentation`
- **Dependencies:** None (enables clean extraction in [Guide 06](06-game-screen-and-use-game-split.md))
- **Test commands:** `npm run test:domain`, `npm run test:presentation`

## Problem & Current State

- `src/presentation/hooks/use-game.ts:92-115` hardcodes a 21-item `MOVE_REJECTION_CODES: ReadonlySet<ActionRejectionCode>` allowlist to distinguish move/rule rejections (which show a feedback banner, trigger `haptics.warning()`, and play `'thud'`) from status/amount rejections (`LEVEL_COMPLETED`, `OUT_OF_MOVES`, `NO_MOVES_REMAINING`, `INVALID_MOVE_AMOUNT`, which stay silent because overlays explain them).
- If a developer or AI agent adds a new `ActionRejectionCode` in `src/domain/models/game-action.ts`, TypeScript compiles cleanly without updating `MOVE_REJECTION_CODES`, silently breaking UI feedback, haptics, and sound for that rejection.

## Target Design & Implementation Steps

1. **Domain helper (Red → Green):**
   - In `src/domain/models/game-action.ts`, add an exhaustive helper:
     ```ts
     export function isMoveRejection(code: ActionRejectionCode): boolean {
       switch (code) {
         case 'LEVEL_COMPLETED':
         case 'OUT_OF_MOVES':
         case 'NO_MOVES_REMAINING':
         case 'INVALID_MOVE_AMOUNT':
           return false;
         case 'COLUMN_NOT_FOUND':
         case 'CARD_UNKNOWN':
         // ... every remaining ActionRejectionCode explicitly listed
           return true;
       }
     }
     ```
   - Because TypeScript checks exhaustiveness with `strict: true` (no `default` branch), adding any new `ActionRejectionCode` produces an immediate compile error until its category is explicitly chosen.
   - Add a unit test in `tests/domain/services/move-validator.test.ts` (or `tests/domain/models/game-action.test.ts`) verifying status/amount rejections return `false` and rule rejections return `true`.
2. **Presentation cleanup:**
   - Remove `MOVE_REJECTION_CODES` from `src/presentation/hooks/use-game.ts` and replace its three call sites (`toFeedback`, `soundCuesOf`, haptic guard) with `isMoveRejection(result.rejection.code)`.
   - Keep `src/domain/models/game-action.ts` covered by Jest coverage (note: remove `/* istanbul ignore file */` at line 1 of `game-action.ts` once it contains runtime code, and ensure the test exercises both branches so domain stays >= 95% coverage!).

## Files to Modify

- `src/domain/models/game-action.ts` (remove `istanbul ignore file`, add `isMoveRejection`)
- `src/presentation/hooks/use-game.ts` (delete `MOVE_REJECTION_CODES`, call `isMoveRejection`)
- `tests/domain/models/game-action.test.ts` (new, tests `isMoveRejection`)

## Documentation Updates

- None required in rule docs (no visible behavior change). Note in `AGENTS.md` only if helpful; the exhaustive TypeScript `switch` makes the rule self-enforcing.

## Verification & Acceptance Criteria

- [ ] `npm run typecheck` fails if a hypothetical extra member is added to `ActionRejectionCode` without updating `isMoveRejection`.
- [ ] `npm run test:domain` passes with >= 95% coverage on `src/domain/`.
- [ ] `npm run test:presentation` and `npm test` pass with zero behavior changes.
