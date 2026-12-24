# UI Context

A map of `src/app/` and `src/presentation/` for GUI work, so a change can start without re-reading the code. Behavior lives in `docs/game-rules.md` (§5.6 input, §12 screens); this file says where it is built. Layers and UI style rules are in [AGENTS.md](../AGENTS.md), drag internals in `docs/architecture.md` §4.1.

## 1. Rules for UI work

- **Docs first:** a visible behavior change (screen, button, flow, text that carries a rule) goes into `docs/game-rules.md` §12 or §5.6 before tests and code. Pure styling needs no rules doc, but update this file when structure changes.
- **Coverage:** `src/presentation/` must stay at 80 (branches, functions, lines, statements); global 85.
- **Boundaries:** components never compute legal moves or read `GameState`; they render view models and call callbacks. Rules stay in `src/domain/`, asked through the selector. Presentation imports nothing from `src/infrastructure/` and no AsyncStorage; it reaches the application only through the `AppServices` methods of `useServices()` (`src/presentation/services-context.tsx`) and the application session. `src/app/_layout.tsx` builds the services with `createAppServices()` and passes them to `ServicesProvider`. Route files stay thin.
- **Doc checks:** `tests/architecture/docs.test.ts` checks links and § references, and bans hard-coded test counts.
- **Expo APIs:** check the SDK 58 docs before touching an Expo, Router, Gesture Handler or Reanimated API (AGENTS.md).
- **Native modules:** only modules bundled in Expo Go. New animation, blur or SVG libraries need a check first.

## 2. Routes and screens

| Route file | Renders | Navigation |
|---|---|---|
| `src/app/_layout.tsx` | `GestureHandlerRootView` > `SafeAreaProvider` > `ServicesProvider` > `AppThemeProvider` > `StringsProvider` > `NewGameProvider` > the theme's status bar and one `PanningBackground` behind a transparent `Stack` (details below) | — |
| `src/app/index.tsx` | `DifficultyPickerScreen`, from `useDifficultyPicker(openLevel)` | Continue: `router.push('/game/[levelId]')`; a difficulty: the same with `new` (`NEW_GAME_ID`); Custom game button: `router.push('/custom')`; Settings button: `router.push('/settings')`; reloads the save on refocus |
| `src/app/settings.tsx` | `SettingsScreen`, from `useSettingsScreen()`; in every build | Advanced settings row: `router.push('/options')`; Back: `router.back()`, or `replace('/')` with no history |
| `src/app/custom.tsx` | `CustomSettingsScreen`, from `useCustomSettings(openLevel)`; in every build | Start game: `router.replace` with `new`, so Back returns to the start screen; `animationTypeForReplace: 'pop'`, so a failed game returns like Back; leaving clears the failure; Back: `router.back()`, or `replace('/')` with no history |
| `src/app/options.tsx` | `OptionsScreen` (Advanced settings), from `useOptions()`; in every build | Back: as Custom |
| `src/app/game/[levelId].tsx` | `GameScreen` | Exit: `router.back()` or `replace('/')` (the start screen enters like Back, `animationTypeForReplace: 'pop'`). `/game/new` searches for the level of the request in `NewGameProvider`; without one it redirects to `/`. A cancelled or failed first search leaves for the screen that asked. New level stays on the route. `entered` comes from `useScreenEntered` (ADR-0042) |

The root layout (`src/app/_layout.tsx`):

- `AppThemeProvider` draws nothing, with the splash screen up, until the saved theme is read. `StringsProvider` gives the Language setting's text table. `NewGameProvider` (`new-game/`) holds the next game's request and the last failure.
- The `Stack` comes from `expo-router/js-stack`: no headers, and the custom full-width slide of `screen-transition.ts` (`slideInterpolator` and `slideTransitionSpec`, 400 ms both ways). Its cards are transparent with no overlay or shadow, and `detachPreviousScreen: false` keeps the leaving screen mounted until its slide ends (ADR-0033).
- `PanningBackground` draws the theme's background. `usePathname()` gives the depth (`backgroundDepth`: `/` is 0, any other route 1), and the background scrolls a third of a screen per depth step over 400 ms (`docs/game-rules.md` §12.8, ADR-0028).
- Failures (`docs/game-rules.md` §12.10): `BackgroundBoundary` draws nothing when the art fails, `unstable_screenErrorBoundary` on the `Stack` replaces one failed screen and the exported `ErrorBoundary` the whole app, both with `RecoveryScreen`.

Screens in `src/presentation/screens/`:

- `difficulty-picker-screen.tsx` — the title (`components/app-title.tsx`), Continue, a `GameRow` each for Easy, Medium, Hard and Custom game, the small Settings button (every build), with the sizes from `layout/picker-layout.ts`; error and replace-confirm states.
- `custom-settings-screen.tsx` — the Custom game screen, in every build: twelve `StepperRow`s (`components/stepper-row.tsx`, shared with Advanced settings) with help, in two sections, Reset to defaults (`components/reset-button.tsx`, shared with Advanced settings) with a confirm dialog, a pinned footer (`custom-footer`) below the list with the error box and Start game, and the replace-confirm dialog (`docs/game-rules.md` §12.3).
- `settings-screen.tsx` — every player setting in every build: a round Back button, `components/greeting.tsx`, title and a scrolling list: Sound and Drag help switches on the same panels as the `StepperRow`s, a `ChoiceGroup` each for Language, Word bank (shown with one bank too) and Theme, the word bank notice and the Advanced settings row (`docs/game-rules.md` §12.7).
- `options-screen.tsx` — Advanced settings (`options` in the code): option stepper rows in seven sections (no player setting), the last of them the sound menu, Reset to defaults with a confirm dialog, the latest sound failure (`docs/game-rules.md` §12.4).
- `recovery-screen.tsx` — title, body and Back to start; reads only the theme and the text table, which work without providers (`docs/game-rules.md` §12.10).
- `game-screen.tsx` — calls `useGame(openLevelId)`, `null` until the level is found; runs the search (`hooks/use-new-game-search.ts`, cancelled through an `AbortSignal`) for a new game and for New level, and takes the hardware back button only meanwhile (`hooks/use-hardware-back.ts`). Without a level it draws the empty table (`selectors/empty-table-view-model.ts`, header `pending`). It owns menu, rules and confirm visibility, shows loading/error states, renders `GameView`, `GameOverlays` and two `ConfirmModal`s, and computes `dragBlocked` once (not at rest, or any menu, dialog or end overlay open).

## 3. Component tree (game)

```text
GameScreen (SafeAreaView top+bottom)
├─ GameView            — takes the `cues` and `commands` groups; `drag` (callbacks, measure, config) makes it draggable
│  ├─ GameHeader            back button, status pill (level name, categories, moves badge), menu button
│  ├─ pile-row (fixed): DrawPile (one button: draw, or recycle when empty; its count stays on one line and may be wider than the card), WastePile (newest 3 cards, top draggable; over it)
│  ├─ board-area (flex 1)
│  │  ├─ ScrollView board-scroll (vertical, boardClipRef) in a DragProvider
│  │  │  ├─ Foundation         horizontal ScrollView foundation-scroll
│  │  │  │  └─ FoundationSlotView × slots (card-sized drop zone)
│  │  │  │     └─ JOIN_ANIMATIONS | COMPLETE_ANIMATIONS > CategoryCardView   per option; held card while a category completes
│  │  │  │     └─ SlotTargetRing   while Send back picks, in the slot's Pressable above the join animation
│  │  │  └─ Tableau            horizontal ScrollView tableau-scroll
│  │  │     └─ TableauColumnView × columns (drop zone)
│  │  │        └─ DraggableCard? > landing spread > LandedCardPulse > CardEnter > CardMotion > CardView (LockedCardView for a locked top lock) + CardFlip while it turns
│  │  ├─ CategoryCelebration   centered category-complete banner
│  │  └─ FeedbackBanner        bottom hint pill (floats above the action bar; never shifts the board)
│  ├─ GameActionBar         bottom row of pill buttons (Undo; Send back while stuck); `actions` from GameScreen; taps blocked during a drag (look unchanged); only a disabled item's label and icon fade; the buttons have 12 points of side padding instead of 24 on windows under 400 points wide, so the two German ones share a row
│  ├─ DragLayer   ghost of the carried cards
│  ├─ CardTravelLayer   cards flying between places; never takes a touch
│  ├─ WinBurst   the burst of a won level, under a `win-shield`; never takes a touch
│  ├─ ShuffleLayer   five card backs shuffling on the UI thread while a level is searched for (`layout/shuffle-pose.ts`)
│  ├─ DealLayer   ghost cards dealt from the draw pile; never takes a touch
│  └─ KeyFlightLayer   a collected key flying to its lock; never takes a touch
├─ GameOverlays           MenuModal, RulesModal, LevelCompletedOverlay, OutOfMovesOverlay
└─ ConfirmModal × 2       restart-confirm-modal, new-level-confirm-modal
```

- Dealing (`docs/game-rules.md` §12.9): `GameView`'s `motion` (phase, `onDealt`) comes from `useTableMotion`, which adds timers and the Deal sound to the pure reducer `models/table-motion.ts` (`rest`, `fading`, `covered`, `shuffling`, `dealing`). After a shuffle (`fromCentre`), `DealLayer` takes over the deck as it lies (`shuffleRound`). Outside `rest` a transparent `table-shield` covers the piles, board and action bar; a tap in `dealing` finishes. `TableMotionContext` gives the phase to `FadingCards`, which hides cards behind their `EmptyCardPlace` outline without remounting them. `DealLayer` measures the draw pile and tableau cards (`CardRectsProvider`) and flies ghosts from one shared clock (`layout/deal-timing.ts`).
- Transient messages float above the board and never change its layout. A completed category shows only `CategoryCelebration` in the middle of the screen. `FeedbackBanner` shows every other move message, always a hint, as a small, neutral, translucent pill near the bottom edge. It fades, ignores touches, and a new hint replaces the current one.
- `CardView` picks `WordCardView`, `CategoryCardView`, `FaceDownCardView` (`card-back.tsx`) or, for `card.locked`, `LockedCardView` (dark slate card, large lock in the lock color, its shape, a `collected / total` pill from `WordCountBadge` with `tone="lock"`); it forwards taps only. `LockMarkView` draws the lock or key icon and the shape on the strip of a face-down card (`card.lockMark`). `CardRectsProvider` (`card-rects.tsx`) keeps the views of the board's places (tableau and waste cards, foundation slots, draw pile; `useBoardRects`, shared by `GameScreen` with `useGame`) and measures them synchronously with `measureNow` (`null` without `getBoundingClientRect`), and `KeyFlightLayer` measures a key and its lock there and animates a key between them, landing in the middle of a top lock or on the strip mark of a buried one (`keyLandingPoint`, `layout/lock-mark.ts`; `docs/game-rules.md` §13); a missing card drops the flight.
- Flights (`docs/game-rules.md` §5.6): `models/card-travel.ts` (`planCardTravel`, pure) compares the board before and after an operation and names the cards that changed their place. `use-game-cues.ts` measures each origin before React renders the new state; `CardTravelLayer` measures the targets in a layout effect and draws copies of the cards. `BoardEffectsContext` tells the real cards, slots and draw pile to wait: a flying card is invisible but keeps taking taps.
- `CardMotion` moves a card's drawing inside `DraggableCard` (lift of the selection, shake of a refusal). `use-card-flip.ts` turns an uncovered card or an opened lock (`CardFlip`, shared with `CardDrawTurn`) and sits in `TableauCard` above `DraggableCard`, which remounts its content. `SlotFlash` is the red ring of a refused word, `foundation-motion/settle.tsx` the settle of a placed category, `useCountUp` the word count and granted moves, `WinBurst` and `StarPop` the win. Their poses and times are in `layout/card-motion-pose.ts`, `layout/win-burst-pose.ts` and `layout/card-travel-timing.ts`. All use Reanimated with `ReduceMotion.Never`.
- Dialogs: `OverlayFrame` (transparent `Modal`, dark backdrop, centered card) + `DialogButton` (`primary` in the theme's main button color, `secondary`, `danger`). `ConfirmModal`, `MenuModal`, `RulesModal` and both overlays use it; reuse it for new dialogs. Its opt-in `dismissOnBackdrop` (only `MenuModal`) puts a silent `Pressable` behind the card, as a sibling, that calls `onClose`. `OverlayFrame` keeps every dialog clear of the system bars (safe-area insets). `RulesModal` scrolls in a `FadingScrollView`, whose bottom edge fades while more text waits.
- Slot animations live in `components/foundation-motion/`: `slot-animation.ts` (the shared `SlotAnimationProps` and `usePulse`), one file per animation (`pulse.tsx`: `DipPulse`, `GlowPulse`), and `index.ts` with two registries keyed by option value: `JOIN_ANIMATIONS` (Word joins category) and `COMPLETE_ANIMATIONS` (Category completes). The slot imports only the registries. A dedicated completion animation is a new file, a new `completeAnimation` choice with its text, and one registry line. A join animation plays when the slot's `pulseKey` changes, never on mount (`docs/game-rules.md` §8.2); a completion animation plays on mount while the slot holds a completing category and calls `onDone` at its end (§8.3). Both options come through `GameView`. Both sit inside the slot's `Pressable`, so the drop zone is never transformed.
- `LandedCardPulse` is the smaller version for cards that just landed on a tableau column (`docs/game-rules.md` §6.2). `TableauColumnView` runs one `usePulse` on `column.pulseKey` and every card shares that progress, so a stack dips as one piece (each card scales about the run's centre). Only the cards in `column.pulseCardIds` animate; every card keeps the wrapper, so the end of a pulse never remounts a card, and the drop zone is never transformed.
- `CardEnter` is the one-shot enter animation; it is instant for cards that just landed from a drag. It reads `animate` once at mount. In `WastePile` it wraps `DraggableCard?`, so the card uncovered under a taken top card does not replay the entrance. `WasteCard` in `waste-pile.tsx` holds the word turn (§7) above `CardEnter` and `DraggableCard`, so that remount does not lose it. `TableauCard` in `tableau-column-view.tsx` does too.
- A drawn card (`docs/game-rules.md` §7.1) skips `CardEnter`: the real card waits at its place, invisible but touchable, while `CardDrawTurn` turns a copy over (`layout/draw-turn.ts`). `useWasteFan` slides the older cards and keeps the one leaving until it is covered.

## 4. View models and hooks

- `selectors/game-view-model.ts` — `selectGameViewModel(state, level, { selection })` is pure. It returns `GameViewModel`: level name, status flags, moves, category counts, `tableauColumns`, `foundationSlots`, `drawPile`, `wastePile`.
  - Each `CardViewModel` has `label`, `kind`, `faceUp`, `selected`, `draggable`, `dragStackCardIds`, `wordCount` (`{ current, total }` on a face-up category card, otherwise `null`; `docs/game-rules.md` §8.5) and `stackMark` (a face-up category card with saved words), and the lock fields `lockMark` (`{ role: 'lock' | 'key', color }` on a face-down lock or uncollected key), `locked` (a locked lock on a column top: pressable, never draggable) and `keyCount` (its `{ current, total }` keys).
  - Columns and slots carry `validDestination`, which comes from the domain validator and only feeds the drop zones.
  - The view model also has `isStuck` and `canSendBack` (`docs/game-rules.md` §8.6). With the option `sendBackPicking`, occupied slots carry `sendBackTarget`.
- `selectors/difficulty-picker-view-model.ts` — Continue entry and difficulty options.
- `models/selection.ts` (`Selection`, `locateSelection`) and `models/destination.ts` (`Destination`, `destinationAction`) map a tap or drop to a `GameAction`. The engine still decides legality.
- `selectors/custom-settings-view-model.ts` — the Custom sections and rows (label, value text, `help`, `available`, whether each stepper can move) and `canReset`, `stepCustomSetting` (one clamped step) and `describeCustomGenerationError` (the timeout text, with the most-missed check, else `errorText`); both take the text table.
- `options/presentation-options.ts` — the cards, drag, motion, haptics and sound options: default, range and choices of each. `options/app-options.ts` joins them with the application's options (`AppOptions`), reads the store's value and steps an option.
- `selectors/options-view-model.ts` — the Advanced settings sections and rows (label, value text with unit or choice name, whether each stepper can move); takes the text table.
- `selectors/rules-view-model.ts` — the How to play sections; the "Moves" text follows the Wrong association option (`docs/game-rules.md` §9).
- `hooks/use-options.ts` — steps an option or resets all through the options store, and a step of the vibration strength previews it; `hooks/use-settings-screen.ts` — the screen's rows (`selectSoundRow`, `selectDragHelpRow`, `selectLanguageChoices`, `selectWordBankChoices`; each takes the text table), the Theme choices and the word bank notice (shown while the word bank differs from the one the screen opened with), all saved through the player-settings store; `hooks/use-app-options.ts` — the live options, checked by `readAppOptions` (`useSyncExternalStore`), read by `GameScreen` (drag config) and `useGame` (undo availability).
- `hooks/use-word-turn.ts` — the turn of a waste or tableau card's word between its strip and its face: a Reanimated progress value (it continues from where it is when the direction changes) and a `turning` flag; a newly mounted card is at rest, and a new `dealKey` shows the resting state at once.
- `hooks/use-custom-settings.ts` — loads the saved values and the save, steps or resets values and saves each change, asks for a Custom game through `NewGameProvider` and turns its failure into the error text.
- `hooks/use-game.ts` — the game controller. It composes the hooks below into four groups: `board` (phase, view model, `selectedCardId`, `canUndo`), `commands` (taps, drags, buttons, `reload`), `cues` and `newLevel` (`available`, `error`, `begin`, `end`, `clearError`). Each hook clears its own state when the session key changes.
  - `use-game-session.ts` loads through a `GameSession`, owns `canUndo`, the flush on background and `runOperation`, the one path for every session call. `getSession()` is `null` until the level has loaded and while New level holds the session (`hold`, `release`), so no action and no save gets through then. Its `useSessionKey` names the current session.
  - `use-board-pick.ts` keeps what the next tap acts on (presentation state): the selected card or the Send back pick, never both. Handlers read it with `getPick()`, because two inputs can come before React renders again.
  - `use-game-interaction.ts` turns taps and drags into actions (`pressCard`, which answers a locked top lock with the "Needs N more keys." hint and no move, `beginDrag`, `dropCard`, `cancelDrag`; a drop with no target, or on its own column, gets the `warning` haptic and `thud`, a system `cancelDrag` stays silent).
  - `use-game-cues.ts` holds the transient cues:
    - `feedback` (hints only; a completed category gives no hint).
    - `celebration` (cleared after 1.2 s).
    - `pulse` (a new id and slot on each correct assignment that leaves the category open; the selector turns it into the slot's `pulseKey`; cleared after 1.5 s, so a rebuilt board never counts it again).
    - `columnPulse` (a new id, the destination column and the landed card ids on each applied tableau placement; cleared after 0.9 s, so a rebuilt board never replays it; the selector turns it into the column's `pulseKey` and `pulseCardIds`).
    - `keyFlights` (one per key collected by the last forward operation, ended by `onKeyFlightDone(id)` or a 1.5 s cap).
    - `travels` (the flights of the last operation, with their faces and measured origins; none for a drag, a rejection or a wrong association; ended by `onTravelDone(id)`, `endTravels` on a selection or drag, the next operation or a 1 s cap) and `pileWaiting`.
    - `activation`, `refusal`, `movesPulse` and `movesCountUp` (a placed category, what a refused move points at, the badge pulse and the count of granted moves).
    - `win` (set only when a move completes the level; the dialog waits for it; `onWinDone(id)`, `skipWin` or a 2.5 s cap ends it). A pulse, completion or activation carries the `delayMs` until its flight lands.
    - `completing` (id, slot and category of a just-completed category; ended by `onCompletionDone(id)`, the next operation, load, or a 1.5 s cap; the selector turns it into the slot's `completing` look).
    - `drawnCardId` (cleared by the next result or after 0.6 s).
    - `dealKey` (counts restarts, raised with the restarted state, so the board shows it at once).
  - `use-game-buttons.ts` has the other commands: draw, recycle, `grantMoves`, undo, restart and `toggleSendBack`.
  - `use-new-level.ts` holds the session while `GameScreen` searches for a New level (`begin`) and releases it after a cancel or a failure (`end`). After a success it stays held, because the old game must not save over the new one.
  - The facade adds the view model and `hint` (the pick hint, else the transient hint, else the stuck hint, which has one text with Send back and one without).
- `game-feedback.ts` — pure, React-free policy for one result: `toFeedback`, `soundCuesOf`, `hapticsOf` (a successful draw or recycle gets the `select` tick, a card move `move`), `intentOf`.
- `hooks/use-difficulty-picker.ts` — reads the save, asks for a new game through `NewGameProvider`, holds the error state.
- `haptics.ts` — `select`, `move`, `success`, `warning`, each taking the vibration strength; Strong plays success and warning as two Heavy impacts; failures are swallowed.
- `sound/sound-cues.ts` — the `SoundCue` names, the priority table and `pickCue`.
  - `sound/sound-banks.ts` — `SOUND_BANKS` (bank → cue → file in `assets/sounds/`, or `null` to silence that cue; swapping a sound is one line) and `soundBanksOf`, each cue's bank from the advanced settings.
  - `sound/sound-player.ts` — one `expo-audio` player per file, loaded from a local file, `play(cue)`, `setBanks` (from the next sound; players no cue uses are released then, once their file has loaded), `configureAudio()`; a failure never reaches the game, and a failed player loads its file again at its next play. Every sound file lasts at least 1 s, padded with silence, because expo-audio 58 on Android keeps the first play of a shorter one silent.
  - `sound/sound-errors.ts` — the latest failure, logged in a development build and shown on the Advanced settings screen.
  - `hooks/use-sound-banks.ts` — mounted in the root layout, passes the sound menu's choices to the player.
  - `hooks/use-sound.ts` — `play(cue)` that does nothing while the Sound switch is off (`docs/game-rules.md` §12.5).
- `hooks/use-hardware-back-sound.ts`, `use-hardware-back.ts`, `components/sound-modal.tsx` — Android Back plays `tap`.
- `components/sound-pressable.tsx` — a `Pressable` that plays `tap` before `onPress`; every non-card button uses it, except the sound menu's steppers, which play the chosen sound instead (`hooks/use-options.ts`). Outside a `ServicesProvider` it is a plain `Pressable`.
- `i18n/` — every user-facing string, one table per language: `strings-en.ts` (`en`, the shape), `strings-de.ts` (`de`, typed `Strings` from `types.ts`, so a missing key or wrong function signature is a type error), grouped by screen (`recovery`, `picker`, `game`, `settings`, `feedback`, `confirm`, `newLevel`, ...).
  - `strings-context.tsx`: `StringsProvider` (mounted in `src/app/_layout.tsx` inside `AppThemeProvider`) gives the table of the Language player setting, and `useStrings()` reads it (English outside a provider), so a change shows at once.
  - Components call `useStrings()`; pure modules (`toFeedback`, `selectRulesSections`, the Settings row selectors, `selectGameViewModel`, the picker view model) take the table as an argument.
  - `level-name.ts` names a level's difficulty from its ID in the current language.
  - `error-text.ts` turns a failure into player text (`errorText`); the application's English error messages are never shown.
  - Plurals are written per table. Never inline copy in a component, and never show `level.name` or a theme name from the domain.

A new UI need usually means: add a field to the view model (unit-tested), render it in a component, add strings.

## 5. Drag code (`src/presentation/drag/`)

- `drag-context.tsx` — `DragProvider` and `useDrag()`: active drag, shared translation values, zone registry, `startDrag`/`finishDrag`/`cancelDrag`, `isCarried`, `isLanded`, `landingRun` (the run just dropped on a column, for 150 ms), `boardClipRef`. Outside a provider `useDrag()` is inert, so components render without gestures.
- `draggable-card.tsx` — `usePanGesture` (`minDistance` 7, `enabled` = `card.draggable`) in a `GestureDetector`; gesture test ID `drag-card-<id>`.
- `use-drop-zone.ts` — registers a `Destination` with an optional clip ref (the parent ScrollView). `legal` and `empty` are read through refs: `empty` tells a redirected card to land on the placeholder instead of one strip below the last card, because an empty column is as tall as a column of one card. `drop-zones.ts` — pure `findDropTarget`.
- `throw-aim.ts` — `aimDrop(point, velocity, zones, source, { minSpeed, coneDegrees, nearRadius, help })`, pure: the pile under the finger wins, else a fast release throws and a slow one takes the nearest target in reach. Zones carry `legal` (from the view model's `validDestination`, registered through `useDropZone`'s `legal` option and read at release); `findDropTarget` ignores it. `finishDrag` takes the release velocity from `DraggableCard`; a redirected move puts the drag in the `flying` phase.
- `drag-layer.tsx` — renders the ghost stack: lift spring, tilt with sideways speed, flight with spin and a landing bounce for a redirected card, and a snap-back with overshoot. A `fold` value closes a carried run around the grabbed card by transform only (`layout/run-fold.ts`); the layout stays at full spacing. The drag tunables come from the options (`useAppOptions`) and the Drag help setting (`usePlayerSettings`), through `dragConfigOf` (`docs/game-rules.md` §12.4).
- `use-landing-spread.ts` — the transform that slides a dropped run's cards out from its lowest card, used by each tableau card. Its start is chosen when the card mounts, so no frame shows the full spread first. A spread that has started always runs to its end, even when the next drag starts during it.
- Drag is blocked while a menu, rules, confirm or end overlay is open. Every board ScrollView sets `scrollEnabled={!isDragging}`. Shared values use `.get()`/`.set()` (React Compiler).

## 6. Styling

- **Themes** (`src/presentation/themes/`, ADR-0024): a `Theme` holds every visual:
  - `colors` by role (`ThemeColors`: card faces, header pill, icon buttons, moves badge, the `burst` colors of a win, count badge, empty slots, action pill, panels, dialogs, banners...).
  - `fonts` (regular, medium, bold, heavy, `greeting` as text styles; `fontAssets` to load and `fallbackFonts` until they load).
  - `cardLabelWidths` (the letter widths of its card fonts, §7).
  - `radii` (with `cardRatio`; `cardRadius(width, theme)`).
  - `shadows` (the eight roles `card`, `cardBack`, `categoryCard` (face-up category cards; the same as `card` except in Neon Horizon, where it is pink), `floating`, `button`, `headerPill`, `movesBadge`, `movesBadgeLow` (laid over `movesBadge` at 5 moves or fewer); a glow is a `boxShadow` without `elevation`, and `cardBack` glows inward because the tableau clips at its edge).
  - `Background`, the art behind every screen, drawn once by `PanningBackground` in a container a third wider than the screen and seamless across it (Sunny Meadow, Neon Horizon); a flat theme ignores the pan.
  - Text drawn straight on the art uses the `textOnBackground` roles and `accentOnBackground` with `backgroundTextShadow` (Sunny Meadow and Neon Horizon: a navy halo; Classic Felt: none), the start screen title uses `titleOnBackground` with `titleTextShadow` (Sunny Meadow: dark navy, readable on sky and clouds; Neon Horizon: white in a blue halo; Classic Felt: gold), the greeting `greetingOnBackground` with `greetingTextShadow`, and an outlined button there is filled with `backgroundButton`, as are the choice buttons on Settings, but not the word bank notice.
  - The registry test checks Sunny Meadow's halo and fills at 4.5:1 over the lightest art, and its title and greeting colors at 4.5:1 over the sky and a cloud, Neon Horizon's halos and fills at 4.5:1 over its art, its selection rings at 3:1 over its dark floor, the shadow roles, and in every theme the locks, the selection ring and the empty slots at 3:1, and the card labels, moves badge, setting values and outlined buttons at 4.5:1.
  - `registry.ts` lists `THEMES` (Sunny Meadow first, the default; Classic Felt; Neon Horizon) and `resolveTheme(id)`.
  - `AppThemeProvider` reads the Theme player setting; `useTheme()` outside a provider gives the default theme.
- Adding a theme: one file or folder that exports a `Theme`, one entry in `THEMES`. The registry test checks that it fills every role. Sunny Meadow and Neon Horizon draw their art with `react-native-svg` and share Nunito (`@expo-google-fonts/nunito`) through `themes/nunito.ts`; the Neon Horizon colors are named once in `neon-horizon/palette.ts`, and its background art keeps its own; Classic Felt reuses the tokens in `theme.ts`, which also holds `spacing`.
- Each component ends with a module-level `makeStyles = (theme: Theme) => StyleSheet.create(...)` and reads it with `useThemedStyles(makeStyles)`, built once per theme. Components write no color literal and import no `colors`, `radii` or `shadows`; `tests/architecture/presentation-dependencies.test.ts` checks both.
- Icons: `icons/symbol-icon.tsx` (Material Symbols, filled, through `expo-symbols`; SF Symbols on iOS) and `icons/control-icons.ts` (back, menu, undo, send back, settings, info, each with a text fallback). `components/round-icon-button.tsx` is the round themed button, also Back on every screen that has one.
- Lock colors are the theme's `locks` record (red, orange, violet, white), and the locked card, its pill and the mark backdrop are the `lockedCard`, `lockedCardBorder`, `lockPill`, `lockPillText` and `lockMarkBackdrop` roles.
- Layout of the look (every theme): pale word cards (cream; icy lavender in Neon Horizon), category cards in the theme's own color (yellow; orchid with a soft pink edge in Neon Horizon) with a "CATEGORY" kicker (left out on cards narrower than 65 points, `categoryKickerFontSize`) and, while their full face shows, a word-count pill (`2 / 5`) at the bottom, the same `WordCountBadge` as in a foundation slot, patterned backs drawn with views (no image assets), a ring on the selected card and on the Send back target slots only, colored `selection` on a word card and `categorySelection` on a category card or slot (different only in Neon Horizon) (a landed card's ring uses `landedGlow`), a disabled action bar button that keeps its solid fill and fades only its label and icon. Covered waste cards show their word rotated in their visible strip; covered face-up tableau cards show theirs on one line in their top strip (§7). Legal destinations are never drawn.
- No visible section headings or pile names: the board shows no "Foundation", "Tableau", "Draw pile" or "Waste pile" text. Empty piles are dashed outlines; an empty foundation slot shows only a plus, the empty waste pile is blank, and the empty draw pile shows a faint ↻ only while a tap would recycle. Tests find these elements by test ID, never by visible pile text.
- The React Compiler is on (`app.json`), so new components need no manual `memo`.

## 7. Phone layout

- Portrait only; `userInterfaceStyle` is automatic but the UI always uses the chosen theme, never a system light or dark mode.
- `layout/card-layout.ts`: card width = (window width − 2 × 12 padding − 6 gap between cards) ÷ n, floored, at most 104, where n is the larger of the column count and the foundation slot count; height = width × 1.4. There is no minimum: cards shrink until both rows fit (Custom: up to 8 columns and 6 slots). This one size is used for every card and pile: tableau, waste, draw pile and foundation.
- Centred card words (`layout/card-label.ts`): `fitCardLabel` fits the word on a word card (`wordCardFontSize`) and the name on a category card (`categoryCardFontSize`: width ÷ 4.8, rounded, at least 9 points) before they are drawn, so a line never breaks inside a word.
  - It estimates each word's width from a table of letter widths for the font the label is drawn in, the theme's `cardLabelWidths` (system fonts, and the Nunito themes until Nunito loads: bold widths measured on Droid Sans Bold, which runs wider than the phone's Roboto for most letters but narrower for a few, such as S, T, s and the hyphen; Sunny Meadow and Neon Horizon: Nunito Bold for words and Nunito ExtraBold for category names), against the card width minus the padding (`cardLabelPadding`: 4 points, or 1 under 51 points wide) and the 3-point selection ring on each side. The ring lies over the card: selecting never changes its size or text area.
  - The fitter places every line break itself and returns the text with a newline at each one, because Android's own line breaker does not break after a hyphen (it drew `Flip-Flo` over `ps`): Android only draws the lines.
  - A label that fits on one line stays on one line. Otherwise it breaks between its words and after its own hyphen (`Flip-` over `Flops`, `Wild` over `Animals`), filling each line greedily, and never inside a word.
  - A word too wide at full size shrinks. A word that would shrink below the **Break words below** option (`CardSplitProvider` in `GameScreen` hands it to the cards) splits once at its hand-picked point in `layout/word-splits*.ts`, with a hyphen (`Screw-` over `driver`), if that draws it larger; halves never share a line. A half that is still too wide shrinks again, down to 60%; an unlisted word only shrinks, down to 70% (ADR-0049).
  - A label never gets more lines than its Text allows (`WORD_LABEL_MAX_LINES` 3, `CATEGORY_LABEL_MAX_LINES` 2): it shrinks first so that more words share a line; when no size down to 70% gives few enough lines, a split word stays whole and the label may shrink down to 60% (`Workshop` over `Tools` on the narrowest Hard card).
  - A test checks that every word and category name in each bank fits every 4- to 8-column card on a 360- to 480-point-wide phone in every theme's card fonts, and has a split point if it would shrink below 85% (the test lists the exceptions).
  - `npm run report:card-labels` redraws every label of both banks (an umlaut measured as its base letter) with Roboto's widths and kerning, as Android does, (wrapping only at spaces and at the fitter's newlines, never after a hyphen) and lists the labels that break inside a word, get cut off or nearly fill their line, at font sizes 100%, 115% and 130%; it only reports, outside `npm test`.
- Tableau overlap: every covered card in a column, face-up or face-down, shows the same strip along its top (`tableauStripHeight` in `card-layout.ts`): one line of the word card font (`wordCardFontSize`: width ÷ 4.6, rounded, at least 9 points) at a line height of 1.25 × that size, rounded, plus a 3-point border above and below.
  - `stackCardOffset` pulls each card up by the card height minus that strip.
  - A covered face-up card leaves its centred word (and a category's kicker) out and writes the word or category name on one line in the strip instead (`topStripHeight` on `CardView`), in the font and at the fitted size of its centred label, so a word that fits on one line looks the same in both places; a longer one is drawn at the largest size that shows it whole (`fitStripLabel`, in the card width less 4 points on each side), never cut off.
  - The drag ghost uses the same strips and is lifted by one strip (`stackCardStep`) for each card above the grabbed one, so the grabbed card stays under the finger; a carried run closes by transform, not layout (§5).
  - While the cards above a card are being dragged, a card that is not itself carried shows its normal centred word.
  - When cards land on a face-up word card, or leave it by an undo, its word slides between the centre and the strip in 180 ms: `useWordTurn` drives it and `tableauWordTurnGeometry` (`layout/word-turn.ts`) sizes it. Both words are mounted, inside the card, only during the slide, so the placed card covers them; they share centre and path and crossfade while the moving word is still under the placed card. Nothing moves while the placed card is in the player's hand.
- An empty tableau column is exactly one card in size, like every other empty pile, so a column does not change height when its last card leaves or its first card lands.
  - While its bottom card is carried by a drag, or is still flying to the column, `TableauColumnView` draws the same placeholder (`tableau-emptied-<index>`) behind the hidden cards. It is absolutely positioned and takes no touches, so the column keeps its height and its drag gesture.
- Foundation slots are exactly one card in size, empty or filled, spread across the full screen width: the gaps between slots are equal and each outer slot sits half a gap from the screen edge (gap = (screen width − slots × card width) ÷ slots, rounded down to whole points and at least the 6-point column gap; the row is centered, so rounding leaves at most a point or two split between the edges).
  - An active slot shows its category card with a gold progress badge (`2 / 5`, one line; `wordCountPillSize` makes it smaller on a narrow card) and no list of assigned words.
  - The foundation and tableau always fit the screen width; the tableau columns are centred. The board scrolls vertically below the fixed pile row.
- Pile row: above the foundation, with the piles right-aligned: the draw pile in the right corner and the waste pile to its left.
  - The waste shows at most its newest three cards (`WASTE_VISIBLE_CARDS` in the selector); older cards are hidden, with no counter.
  - The three fan out to the left: the oldest shown sits next to the draw pile and the top card is leftmost, so from the third draw on the top card always lands in the same spot. Playing the top card brings the next hidden card back beside the draw pile.
  - Each covered card shows a strip down its right edge (`wasteStripWidth`: 38% of the card width, at least 22 points), and its word or category name runs down that strip, turned 90° clockwise, on one line (`wasteStripFontSize`, 11 to 14 points); the covered card leaves its horizontal word out. A long word is drawn smaller to show whole (`fitStripLabel`).
  - While the card above it is dragged, the card shows its horizontal word; it turns back when the snap-back starts.
  - Whatever uncovers or covers a card, its word turns between strip and face in 180 ms (the snap-back time if that is shorter): `useWordTurn` drives it, `components/word-turn-views.tsx` draws it and `wordTurnGeometry` (`layout/word-turn.ts`) sizes it. The two texts are mounted together only during a turn, where they share centre and angle and crossfade; a category card's extras fade with them.
  - The fan is at most about two card widths wide (tested to fit beside the draw pile), so it never scrolls.
- Start screen title (`layout/app-title.ts`, `appTitleSizes(windowWidth)`): the nine letter cards and their gaps fit between the side paddings, with cards at most 44 points wide, and the word under them is a seventh of that width, at most 60 points, shrinking further if a font is wider. Both ignore the phone's font size.
- Start screen sizes (`layout/picker-layout.ts`, `pickerSizes(windowWidth, availableHeight)`): the regular sizes (64 point buttons) if the whole screen fits, otherwise the compact ones (games 52, Continue 60, tighter spacing). The height is the safe area's (`useSafeAreaFrame` less the `useSafeAreaInsets`), because `useWindowDimensions` does not say what the system bars take. Continue always counts, even when hidden, so the buttons do not shrink when the save is read.
- Screens use `SafeAreaView` with `edges={['top', 'bottom']}`. Tests fake a 390 × 844 frame with 47/34 insets.
- No local emulator: layout changes need a check on the physical Android phone in Expo Go.

## 8. Presentation tests

Run `npm run test:presentation` while working (`test:components` for UI only); see the suite table in AGENTS.md.

- `tests/presentation/` — pure selectors, models, layout, strings (`i18n/`: German has every English key), haptics, drop zones. Use fixtures from `@tests/support/fixtures/` (`levels.ts`, `engine.ts`) and real domain `validateGameAction` + `gameReducer` to build states.
- `tests/presentation/ui/` — RNTL 14: `await render(...)`, `screen`, `userEvent`, `within`, `waitFor`. Wrap screens in `TestSafeArea` (`@tests/support/ui/test-utils`), which also provides the gesture root.
- Services: `makeServices(levels, save)` and `makeWrapper(services)` from `@tests/support/ui/test-services`. `makeServices` builds the real services (`createAppServices`) on a `MemoryStorage`, with a fixed seed, a fake clock and the test word bank; `services.stored.game` and `services.stored.customSettings` seed and inspect what is saved. Hooks: `renderHook(() => useGame(id), { wrapper })`.
- Mocks: `expo-router` (push, replace, `useFocusEffect`) per test file; `expo-haptics`, `expo-audio`, AsyncStorage and Worklets are mocked in `tests/support/setup.ts`.
- Drag: pass a fake `drag.measure` to `GameView` (`dragMeasure` to `GameScreen`) that returns rects by test ID, then drive gestures with `fireGestureHandler(getByGestureTestId('drag-card-<id>'), ...)`.
- Query by test IDs (`tableau-column-N`, `tableau-card-<id>`, `foundation-slot-N`, `game-loading`, `game-error`, `confirm-modal-confirm`). Give new interactive elements a `testID`.
- Folders under `tests/presentation/ui/`: `game/` flows, celebration, haptics and New level; `board/` cards, destinations and motion; `drag/`; `difficulty-picker/`; `custom-settings/`; `options/`; `settings/`; `routes/` the real root layout and routes on a fake clock (Back keeps the leaving screen mounted until its slide ends). A new feature gets a file in the matching folder; a new folder goes in the AGENTS.md suite table.

## 9. 3D board (removed)

The 3D board and its code were removed (ADR-0045). Git history keeps them.
