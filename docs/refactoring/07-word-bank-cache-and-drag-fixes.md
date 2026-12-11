# Guide 07 (M1): Cache Validated Word Bank & Fix Drag Inert Stub / `useDropZone` Deps

- **Priority:** Medium (quick wins: eliminates repeated backtracking CPU cost & subtle drag bugs)
- **Complexity:** Trivial (~1.5 hours)
- **Layers:** `infrastructure`, `presentation` (`drag`)
- **Dependencies:** None
- **Test commands:** `npm run test:infrastructure`, `npm run test:presentation`

## Problem & Current State

1. **Uncached word-bank validation (`src/infrastructure/repositories/json-word-bank-repository.ts:21-28`):**
   - Unlike `JsonLevelRepository` (which caches validated levels in a `Map`), `JsonWordBankRepository.load()` calls `validateWordBank(this.rawWordBank)` on **every** call — including `findNoCompatibleSet`'s recursive backtracking (`canPick(21, ids)` in `src/domain/generation/word-bank.ts:316-340`).
   - Every Quick Play, Custom, and New Level generation re-validates the immutable static JSON bundle.
2. **Incomplete inert `SharedValue` stub (`src/presentation/drag/drag-context.tsx:78-79`):**
   - `inertValue()` casts `{ value: 0 } as SharedValue<number>`, omitting Reanimated 4's `.get()` and `.set()` methods (used everywhere because React Compiler is enabled). Calling `.get()` outside `DragProvider` compiles cleanly and crashes at runtime.
3. **Unstable object dependency in `useDropZone` (`src/presentation/drag/use-drop-zone.ts:16-19`):**
   - Callers such as `TableauColumnView` (`tableau-column-view.tsx:40-43`) pass inline object literals `{ kind: 'tableau', columnIndex: column.columnIndex }`.
   - `useDropZone` puts `destination` directly into its `useEffect` dependency array, causing drop-zone unregister/re-register churn whenever object identity changes across renders.

## Target Design & Implementation Steps

### 1. Memoize `JsonWordBankRepository.load()`
- Add a private `cached: WordBank | null = null;` field (or closure variable if converted in [Guide 10](10-unify-search-and-repositories.md)):
  ```ts
  private cached: WordBank | null = null;

  async load(): Promise<WordBank> {
    if (this.cached !== null) {
      return this.cached;
    }
    const result = validateWordBank(this.rawWordBank);
    if (!result.ok) {
      throw new InvalidWordBankError(result.issues);
    }
    this.cached = result.wordBank;
    return result.wordBank;
  }
  ```
- Add a test in `tests/infrastructure/repositories/json-word-bank-repository.test.ts` verifying repeated `load()` calls return the exact same `WordBank` reference without re-validating.

### 2. Complete Inert `SharedValue` Stub in `drag-context.tsx`
- Define a small helper:
  ```ts
  const inertSharedValue = (): SharedValue<number> =>
    ({ value: 0, get: () => 0, set: () => {} }) as unknown as SharedValue<number>;
  ```
- Use it for `translationX` and `translationY` in `inertValue()`.

### 3. Primitive Dependencies in `useDropZone`
- Extract primitive keys from `destination`:
  ```ts
  const kind = destination.kind;
  const index = destination.kind === 'tableau' ? destination.columnIndex : destination.slotIndex;

  useEffect(() => {
    const stableDestination: Destination =
      kind === 'tableau'
        ? { kind: 'tableau', columnIndex: index }
        : { kind: 'foundation', slotIndex: index };
    return registerZone({ destination: stableDestination, ref, clipRef, extendToClipBottom });
  }, [registerZone, kind, index, clipRef, extendToClipBottom]);
  ```
- Add a test verifying re-rendering with a new `{ kind: 'tableau', columnIndex: 0 }` object literal does not call `registerZone` again.

## Files to Modify

- `src/infrastructure/repositories/json-word-bank-repository.ts`
- `src/presentation/drag/drag-context.tsx`
- `src/presentation/drag/use-drop-zone.ts`
- `tests/infrastructure/repositories/json-word-bank-repository.test.ts`
- `tests/presentation/ui/drag/use-game-drag.test.tsx` (or new `tests/presentation/ui/drag/use-drop-zone.test.tsx`)

## Documentation Updates

- None required (pure internal performance/correctness polish).

## Verification & Acceptance Criteria

- [ ] `npm run test:infrastructure` and `npm run test:presentation` pass.
- [ ] `npm test`, `npm run typecheck`, `npm run lint` pass.
