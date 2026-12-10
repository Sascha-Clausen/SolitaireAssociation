# Phase 22 — Sound effects (plan)

**Status:** Approved by Erik (2026-12-10). Phase 20 is merged to master (f483609). Numbered 22 because the category-card animation phase, planned first, takes 21.

**Goal:** Every user action has a short sound that follows the silent switch on iOS and Android, mixes with other audio, and can be turned off with a player-facing **Sound** switch. For now the switch lives in its own section of the development Options screen.

**Scope:** sound effects for board actions, game end, button taps and level ready. Background music is out of scope (§5).

## 1. What the code has today

- Haptics (`src/presentation/haptics.ts`), called from `useGame` (`runOperation`, draw and recycle get `select`, a card move `move`). No sound.
- `docs/architecture.md` §4 (Interaction row) lists sound as deferred.
- Development options live in `OptionsStore` (`src/application/options/`), a release build ignores their entry.

## 2. Decisions (grilled 2026-12-10)

1. **Events:** every board action, game end, button taps, level ready.
2. **Assets:** the user provides one `assets/sounds/sample.m4a`, used for every cue for now. The cue → file assignment is one table (`SOUND_FILES` in `sound-cues.ts`), so swapping a sound is a one-line change. `.m4a` (AAC) plays on iOS and Android. If `sample.m4a` is missing when WP2 starts, stop and ask.
3. **Library:** `expo-audio` (in Expo Go), added with `npx expo install expo-audio`. Its config plugin turns microphone, recording and background playback off.
4. **Audio mode:** `setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false })` once at app start. `playsInSilentMode: false` also mutes on Android silent or vibrate.
5. **Sound switch:** on/off, default on, no volume. Own versioned entry `@solitaire-associations/player-settings` v1 (`{ soundEnabled }`, read field by field), **persisted in release too**. Shown as a **Sound** section (choice row On/Off, `StepperRow`) on the Options screen. Reset to defaults does not touch it. Turning it on plays the tap sound.
6. **Haptics:** unchanged, no switch.
7. **Placement:** playback is presentation-only. The setting needs a port, an AsyncStorage repository and a store shaped like `OptionsStore`.
8. **One sound per action:** the highest priority wins — win/lose > category > place / wrong association / rejected > draw / recycle / undo / restart > select / tap.
9. **Wrong association:** `error` when it costs a move, `thud` when free. Rejected moves: `thud`. Status rejections (game over) stay silent, as haptics do.

### 2.1 Cues

Every cue starts as `sample.m4a`; the last column is a hint for later replacements.

| Cue | Trigger | Suggested sound |
|---|---|---|
| `select` | first selection of a card, drag start | soft tick |
| `place` | applied tableau move, category activation, word assignment | card place |
| `draw` | draw applied | card slide |
| `recycle` | recycle applied | shuffle |
| `undo` | undo succeeds | soft slide |
| `restart` | restart | shuffle |
| `grant` | moves granted | confirmation |
| `thud` | rejected move, free wrong association | soft drop |
| `error` | charged wrong association | error |
| `category` | category completed, level not | chime |
| `win` | level completed | win jingle |
| `lose` | status becomes out of moves | lose jingle |
| `deal` | level ready (picker, Custom, New level) | deal |
| `tap` | every button press except cards, Sound switched on | click |

## 3. Work packages

- **WP0 — open phase:** this plan; `docs.test.ts` budget and `OPEN_PHASE_PLANS`; `docs/architecture.md` §4, `docs/game-rules.md` §12.4 and §12.5, `docs/level-format.md` §10, `docs/ui.md`, AGENTS.md Persistence. `npm run test:domain`.
- **WP1 — player settings:** `src/application/player-settings/` (`PlayerSettings`, `readPlayerSettings`, `createPlayerSettingsStore`), port `src/application/ports/player-settings-repository.ts`, `src/infrastructure/repositories/async-storage-player-settings-repository.ts` (`STORAGE_KEYS.playerSettings`, version 1), `AppServices.playerSettings` (persisted in release, loaded at start), `InMemoryPlayerSettingsRepository` and `makeServices` in `tests/support`. `test:application`, `test:infrastructure`, then `test:fast`.
- **WP2 — assets and player:** `expo-audio`; `assets/sounds/sample.m4a`; `src/presentation/sound/sound-cues.ts` (`SoundCue`, `SOUND_FILES`, priority, `pickCue`), `sound-player.ts` (one lazily created player per distinct file, `play` = `seekTo(0)` + `play()`, failures ignored, `configureAudio`), `hooks/use-sound.ts` (no-op when off); expo-audio mock in `tests/support/setup.ts`; audio set up from `src/app/_layout.tsx`. `test:presentation`.
- **WP3 — game cues:** `useGame` picks one cue per operation (priority, lose transition, charged or free wrong association), plus select, drag start, undo, restart, grant and `deal` on level ready (picker, Custom, New level). Tests in `tests/presentation/ui/game/sound.test.tsx`, picker and Custom tests. `test:presentation`.
- **WP4 — taps and Options:** `SoundPressable` (plays `tap`, then `onPress`) for every button that is not a card; the Sound section on Options (toggle, persists, Reset leaves it, tap on enable). `tests/presentation/ui/options/`. `test:components`.
- **Gate:** `npm test`, `npm run lint`, `npm run typecheck`, `npm run format:check`, `npx expo-doctor`. iPhone (Expo Go): each cue audible; silent switch mutes; music from another app keeps playing; Sound off silences everything and survives a relaunch; no lag on rapid draws. Then history row, delete this plan, AGENTS Status.

## 4. Risks

- Rapid replays (`seekTo(0)` not awaited) may clip on fast taps. Fallback: two players per frequent cue, round-robin.
- Jest: expo-audio needs a manual mock; an asset `require` needs jest-expo's asset transform.
- The Options screen is development-only, so release players cannot reach the switch yet (accepted for now).

## 5. Out of scope

Background music (a later phase: looping player, Music switch, AppState pause, `duckOthers`), volume control, a haptics switch, a player-facing settings screen.
