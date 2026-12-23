# ADR-0036: Locked cards and key cards

- **Status:** Accepted
- **Decided:** 2026-12-21, by Erik (SOL-10)
- **Origin:** SOL-10
- **Bounded context:** Game play, Level generation, Persistence

## Context

SOL-10 adds locks: a card that cannot be seen or used, even on top of a column, until its key cards are face-up. Each lock has one or more keys, which are ordinary word or category cards. The change touches the engine, the generator, the save and, later, the board, so it ships in three steps: engine, generator, save and Custom settings first; the classic board second; the Medium and Hard presets third.

## Decision

- A lock is a **face-down card in the game state**, not a new card type. The state holds `locks` (copied from the level, like `categories`) and `collectedKeyIds`, so the reducer, the validators and the selectors need nothing but the state.
- The **initializer**, not the level definition, turns every lock card face-down. The definition keeps the dealt face state, so a lock dealt as a column top stays face-up there. The level validation, `measureLevel` and the `layout` knob (one face-up card per column) need no change.
- `settleLocks` runs after every action, before the status is resolved: it collects each face-up key and flips each unlocked lock that is a column top. A buried unlocked lock flips like any card when exposed. Collecting and opening cost no move.
- Collection is permanent and part of the state, so undo (state snapshots) un-collects a key and restart closes every lock, with no code of their own.
- The engine rejects a move of a locked card (`CARD_LOCKED`) and onto one (`DESTINATION_LOCKED`) so the board can hint at the missing keys. Everything else follows from the card being face-down.
- The generator **places locks from the witness's timing**: replay the lock-free witness, record when each card first turns face-up and when the witness first touches each tableau card, and give a lock only keys that turn face-up before its first touch. Keys are tableau cards only: the draw pile hides no key, so a draw never collects one. A key never lies in the column of its own lock, whichever side of it; a key below its lock could never be reached, and one above it looked wrong to players. The witness then opens every lock in time, and the replay under the lock rules is the proof. A band that cannot be filled fails the attempt (the `locks` knob); the generator never makes fewer locks.
- Easy holds the lock band at 0 and draws no random number for locks, so an Easy level is what it was. Medium has 1 to 2 locks with 1 to 2 keys, Hard 3 to 4 locks with 1 to 3 keys, and `GENERATOR_VERSION` is 6.
- The rejection carries `lockedCardId`, so the hint "Needs N more keys." counts the missing keys without a second lookup. A tap on a locked top lock shows the same hint without calling the engine, and costs no move.
- The view model marks a face-down lock or uncollected key with `lockMark` and a locked top lock with `locked` and `keyCount`; all three are optional fields, so cards of other boards and fixtures need no change. Color and shape always go together.
- The game save is version 3. A version-2 save is read as a lock-free game. The Custom settings entry grows to twelve values with no version bump, because it is read field by field.

## Consequences

- Invariant 12 (a column top is face-up) has one exception, an unopened lock.
- A new rule about hidden cards must say what it does to a lock.
- The 3D board shows a lock and its keys as plain face-down cards (ADR-0034).

## Rules

- `docs/game-rules.md` §13; `docs/level-format.md` §4.4, §5.7, §7 and §8; `docs/generation.md` §2.1 and §3.4.
