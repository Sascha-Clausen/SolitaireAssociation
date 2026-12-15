# UI Context

A map of `src/app/` and `src/presentation/` for GUI work, so a change can start without re-reading the code. Behavior lives in `docs/game-rules.md` (§5.6 input, §12 screens); this file says where it is built. Layers and UI style rules are in [AGENTS.md](../AGENTS.md), drag internals in `docs/architecture.md` §4.1.

## 1. Rules for UI work

- **Docs first:** a visible behavior change (screen, button, flow, text that carries a rule) goes into `docs/game-rules.md` §12 or §5.6 before tests and code. Pure styling needs no rules doc, but update this file when structure changes.
- **Coverage:** `src/presentation/` must stay at 80 (branches, functions, lines, statements); global 85.
- **Boundaries:** components never compute legal moves or read `GameState`; they render view models and call callbacks. Rules stay in `src/domain/`, asked through the selector. Presentation imports nothing from `src/infrastructure/` and no AsyncStorage; it reaches the application only through the `AppServices` methods of `useServices()` (`src/presentation/services-context.tsx`) and the application session. `src/app/_layout.tsx` builds the services with `createAppServices()` and passes them to `ServicesProvider`. Route files stay thin.
- **Dormant UI:** `LevelSelectScreen`, `useLevelSelect` and the level-select view model stay, tested and unrouted. Do not delete or route them without a new ADR (`docs/adr/0003-quick-play-and-dormant-levels.md`).
- **Doc budgets:** `tests/architecture/docs.test.ts` caps every doc's lines (this file included), checks links and § references, and bans hard-coded test counts.
- **Expo APIs:** check the SDK 58 docs before touching an Expo, Router, Gesture Handler or Reanimated API (AGENTS.md).
- **Native modules:** only modules bundled in Expo Go. New animation, blur or SVG libraries need a check first.

## 2. Routes and screens

| Route file | Renders | Navigation |
|---|---|---|
| `src/app/_layout.tsx` | `GestureHandlerRootView` > `SafeAreaProvider` > `ServicesProvider` > `Stack` (no headers, felt background), light status bar | — |
| `src/app/index.tsx` | `DifficultyPickerScreen` + `RulesModal`, from `useDifficultyPicker(openLevel)`; passes `showCustom={devToolsEnabled()}` | `router.push('/game/[levelId]')`; Custom row: `router.push('/custom')`; Options row: `router.push('/options')`; reloads the save on refocus |
| `src/app/custom.tsx` | Without development tools `<Redirect href="/" />`; otherwise `CustomSettingsScreen`, from `useCustomSettings(openLevel)` | Generate: `router.replace('/game/[levelId]')`, so Back returns to the start screen; Back: `router.back()`, or `replace('/')` with no history |
| `src/app/options.tsx` | Without development tools `<Redirect href="/" />`; otherwise `OptionsScreen`, from `useOptions()` | Back: as Custom |
| `src/app/game/[levelId].tsx` | `GameScreen` | Exit: `router.back()` or `replace('/')`; next/new level: `router.replace` |

Screens in `src/presentation/screens/`:

- `difficulty-picker-screen.tsx` — Easy/Medium/Hard, Continue, How to play, busy, error and replace-confirm states; with development tools on, a Custom row under Hard and an Options row under Custom.
- `custom-settings-screen.tsx` — development only: ten `StepperRow`s (`components/stepper-row.tsx`, shared with Options), Generate, busy row, error box and the replace-confirm dialog (`docs/game-rules.md` §12.3).
- `options-screen.tsx` — development only: option stepper rows in three sections, Reset to defaults with a confirm dialog (`docs/game-rules.md` §12.4).
- `game-screen.tsx` — calls `useGame(levelId)`; owns menu, rules, restart-confirm and new-level-confirm visibility; shows loading/error states; renders `GameView`, `GameOverlays` and two `ConfirmModal`s, and computes `dragBlocked` once (any menu, rules, confirm, win or out-of-moves overlay open).
- `level-select-screen.tsx` — dormant.

## 3. Component tree (game)

```text
GameScreen (SafeAreaView top+bottom)
├─ GameView            — one shell for both boards; `drag` (callbacks, measure, config) makes it draggable
│  ├─ GameHeader            level name, categories, moves, menu, back
│  ├─ classic only: pile-row (fixed, right-aligned): WastePile (newest 3 cards, top draggable), DrawPile (one button: draw, or recycle when empty)
│  ├─ board-area (flex 1)
│  │  ├─ classic: ScrollView board-scroll (vertical, boardClipRef) in a DragProvider
│  │  │  ├─ Foundation         horizontal ScrollView foundation-scroll
│  │  │  │  └─ FoundationSlotView × slots (card-sized drop zone)
│  │  │  │     └─ JOIN_ANIMATIONS | COMPLETE_ANIMATIONS > CategoryCardView   per option; held card while a category completes
│  │  │  └─ Tableau            horizontal ScrollView tableau-scroll
│  │  │     └─ TableauColumnView × columns (drop zone)
│  │  │        └─ DraggableCard? > LandedCardPulse > CardEnter > CardView
│  │  ├─ 3D: Board3DView (falls back to the classic surface when it cannot start)
│  │  ├─ CategoryCelebration   centered category-complete banner
│  │  └─ FeedbackBanner        bottom hint pill (floats above the action bar; never shifts the board)
│  ├─ GameActionBar         bottom row of pill buttons (Undo); `actions` from GameScreen; taps blocked during a drag (look unchanged); only a disabled item fades
│  └─ classic only: DragLayer   ghost of the carried cards
├─ GameOverlays           MenuModal, RulesModal, LevelCompletedOverlay, OutOfMovesOverlay
└─ ConfirmModal × 2       restart-confirm-modal, new-level-confirm-modal
```

- Transient messages float above the board and never change its layout. A completed category shows only `CategoryCelebration` in the middle of the screen. Every other move message ("X does not belong to Y.", "That move is not allowed.", "Words join a category only in a foundation slot.", "+5 moves added.") is a hint, not an error: `FeedbackBanner` shows it as a small, neutral, translucent pill centered near the bottom edge, only as wide as its text, with no tone colors. It fades in and fades out (both instant under Reduce Motion), ignores touches, and a new hint replaces the current one. `FeedbackBanner` speaks each hint and `CategoryCelebration` speaks "Category complete: X" through `useAnnouncement`, because VoiceOver ignores live regions.
- `CardView` picks `WordCardView`, `CategoryCardView` or `FaceDownCardView` (`card-back.tsx`); it forwards taps only.
- Dialogs: `OverlayFrame` (transparent `Modal`, dark backdrop, centered card) + `DialogButton` (`primary` gold, `secondary`, `danger`). `ConfirmModal`, `MenuModal`, `RulesModal` and both overlays use it; reuse it for new dialogs.
- Slot animations live in `components/foundation-motion/`: `slot-animation.ts` (the shared `SlotAnimationProps` and `usePulse`), one file per animation (`pulse.tsx`: `DipPulse`, `GlowPulse`), and `index.ts` with two registries keyed by option value: `JOIN_ANIMATIONS` (Word joins category) and `COMPLETE_ANIMATIONS` (Category completes). The slot imports only the registries. A dedicated completion animation is a new file, a new `completeAnimation` choice with its text, and one registry line; TypeScript asks for the line. A join animation plays when the slot's `pulseKey` changes, never on mount (`docs/game-rules.md` §8.2); a completion animation plays on mount while the slot holds a completing category and calls `onDone` at its end (§8.3). Neither plays under Reduce Motion; both options come through `GameView`. Both sit inside the slot's `Pressable`, so the drop zone is never transformed.
- `LandedCardPulse` is the smaller version for cards that just landed on a tableau column (`docs/game-rules.md` §6.2). `TableauColumnView` runs one `usePulse` on `column.pulseKey` and every card shares that progress, so a stack dips as one piece (each card scales about the run's centre). Only the cards in `column.pulseCardIds` animate; every card keeps the wrapper, so the end of a pulse never remounts a card, and the drop zone is never transformed.
- `CardEnter` is the one-shot enter animation; it is instant under Reduce Motion and for cards that just landed from a drag. It reads `animate` once at mount. In `WastePile` it wraps `DraggableCard?`, so the card uncovered under a taken top card, which turns draggable, keeps its `CardEnter` and does not replay the entrance.

## 4. View models and hooks

- `selectors/game-view-model.ts` — `selectGameViewModel(state, level, { selection })` is pure. It returns `GameViewModel`: level name, status flags, moves, category counts, `tableauColumns`, `foundationSlots`, `drawPile`, `wastePile`. Each `CardViewModel` has `label`, `kind`, `faceUp`, `selected`, `draggable`, `dragStackCardIds`, and `wordCount` (`{ current, total }` on a face-up category card, otherwise `null`; `docs/game-rules.md` §8.5). Columns and slots carry `validDestination`, which comes from the domain validator and only feeds VoiceOver hints.
- `selectors/difficulty-picker-view-model.ts` — Continue entry and difficulty options.
- `models/selection.ts` (`Selection`, `locateSelection`) and `models/destination.ts` (`Destination`, `destinationAction`) map a tap or drop to a `GameAction`. The engine still decides legality.
- `selectors/custom-settings-view-model.ts` — the Custom rows (label, value text, whether each stepper can move), `stepCustomSetting` (one step, clamped to the range) and `describeCustomGenerationError` (the timeout text, with the most-missed check).
- `selectors/options-view-model.ts` — the Options sections and rows (label, value text with unit or choice name, whether each stepper can move).
- `selectors/rules-view-model.ts` — the How to play sections; the "Moves" text follows the Wrong association option (`docs/game-rules.md` §9).
- `hooks/use-options.ts` — steps an option or resets all through the options store, and toggles Sound through the player-settings store; `hooks/use-app-options.ts` — the live options (`useSyncExternalStore`), read by `GameScreen` (drag config) and `useGame` (undo availability).
- `hooks/use-custom-settings.ts` — loads the saved values and the save, steps values (ignored while busy), generates through `createCustomGame` and turns a failure into the error text.
- `hooks/use-game.ts` — the game controller, a thin facade over three hooks that keeps `UseGameResult`: `use-game-session.ts` loads through a `GameSession`, owns the busy guard, `canUndo`, the next shipped level (read only for a shipped level, never for a generated game), the flush on background and `runOperation`, the one path for every session call; `use-game-interaction.ts` keeps `selectedCardId` (presentation state) and turns taps and drags into actions (`pressCard`, `beginDrag`, `dropCard`, `cancelDrag`; a drop with no target, or on its own column, gets the `warning` haptic and `thud`, a system `cancelDrag` stays silent); `use-game-cues.ts` holds `feedback` (hints only; a completed category gives no hint), `celebration` (cleared after 1.2 s), `pulse` (a new id and slot on each correct assignment that leaves the category open; the selector turns it into the slot's `pulseKey`), `columnPulse` (a new id, the destination column and the landed card ids on each applied tableau placement; cleared after 0.6 s, so a rebuilt board never replays it; the selector turns it into the column's `pulseKey` and `pulseCardIds`) and `completing` (id, slot and category of a just-completed category, not under Reduce Motion or on a level win; ended by `onCompletionDone(id)`, the next operation, load, or a 1.5 s cap; the selector turns it into the slot's `completing` look). The facade adds draw, recycle, undo and New level.
- `game-feedback.ts` — pure, React-free policy for one result: `toFeedback`, `soundCuesOf`, `hapticsOf` (a successful draw or recycle gets the `select` tick, a card move `move`), `intentOf`.
- `hooks/use-difficulty-picker.ts` — reads the save, generates levels, busy and error state.
- `hooks/use-announcement.ts` — VoiceOver announcements (live regions are Android-only). `hooks/use-reduced-motion.ts` and `hooks/use-screen-reader.ts` — OS Reduce Motion and screen reader, each read from one shared store in `accessibility-store.ts` (one native query and one OS listener however many components read it; the root layout warms both at launch).
- `haptics.ts` — `select`, `move`, `success`, `warning`; failures are swallowed.
- `sound/sound-cues.ts` — the `SoundCue` names, `SOUND_FILES` (cue → file in `assets/sounds/`, or `null` to silence that cue; swapping a sound is one line), the priority table and `pickCue`. `sound/sound-player.ts` — one `expo-audio` player per file, `play(cue)`, `configureAudio()`; failures are swallowed. `hooks/use-sound.ts` — `play(cue)` that does nothing while the Sound switch is off (`docs/game-rules.md` §12.5).
- `components/sound-pressable.tsx` — a `Pressable` that plays `tap` before `onPress`; every button that is not a card uses it. Outside a `ServicesProvider` (bare component tests) it is a plain `Pressable`.
- `strings.ts` — every user-facing string, grouped by screen (`picker`, `custom`, `game`, `feedback`, `confirm`, `newLevel`, ...). Never inline copy in a component.

A new UI need usually means: add a field to the view model (unit-tested), render it in a component, add strings.

## 5. Drag code (`src/presentation/drag/`)

- `drag-context.tsx` — `DragProvider` and `useDrag()`: active drag, shared translation values, zone registry, `startDrag`/`finishDrag`/`cancelDrag`, `isCarried`, `isLanded`, `boardClipRef`. Outside a provider `useDrag()` is inert, so components render without gestures.
- `draggable-card.tsx` — `usePanGesture` (`minDistance` 7, `enabled` = `card.draggable`) in a `GestureDetector`; gesture test ID `drag-card-<id>`.
- `use-drop-zone.ts` — registers a `Destination` with an optional clip ref (the parent ScrollView). `drop-zones.ts` — pure `findDropTarget`.
- `throw-aim.ts` — `aimDrop(point, velocity, zones, source, { minSpeed, coneDegrees, nearRadius, help })`, pure: the pile under the finger wins, else a fast release throws and a slow one takes the nearest target in reach. Zones carry `legal` (from the view model's `validDestination`, registered through `useDropZone`'s `legal` option and read at release); `findDropTarget` ignores it. `finishDrag` takes the release velocity from `DraggableCard`; a redirected move puts the drag in the `flying` phase.
- `drag-layer.tsx` — renders the ghost stack: lift spring, tilt with sideways speed, flight with spin and a landing bounce for a redirected card, and a snap-back with overshoot (all still under Reduce Motion). The drag tunables come from the options (`useAppOptions`) and the Drag help setting (`usePlayerSettings`), through `dragConfigOf` (`docs/game-rules.md` §12.4).
- Drag is blocked while a menu, rules, confirm or end overlay is open. Every board ScrollView sets `scrollEnabled={!isDragging}`. Shared values use `.get()`/`.set()` (React Compiler).

## 6. Styling

- Tokens in `theme.ts`: `colors` (felt, feltDark, feltLight, cardFace, categoryCard, cardBack, gold, text, danger, success, overlay...), `spacing` (xs 4 to xxl 32), `radii`, `typography`, `shadows.card` and `shadows.floating`.
- Each component ends with its own `StyleSheet.create`. Translucent whites on felt (`rgba(255, 255, 255, 0.x)`) are used inline; prefer a token for anything new.
- Look: green felt, cream word cards, yellow category cards with a "CATEGORY" kicker and, while their full face shows, a gold word-count pill (`2 / 5`) at the bottom, the same `WordCountBadge` as in a foundation slot, blue patterned backs drawn with views (no image assets), gold ring on the selected card only. Covered waste cards show their word rotated in their visible strip; covered face-up tableau cards show theirs on one line in their top strip (§7). Legal destinations are never drawn.
- No visible section headings or pile names: the board shows no "Foundation", "Tableau", "Draw pile" or "Waste pile" text. Empty piles are dashed outlines; an empty foundation slot shows only a plus, the empty waste pile is blank, and the empty draw pile shows a faint ↻ only while a tap would recycle. VoiceOver keeps the pile and slot labels (`Empty foundation slot N`, `Draw, N cards left`, "Recycle waste" on an empty draw pile that can recycle, `Draw, 0 cards left` disabled with no hint when both piles are empty, "Waste empty"), so tests find these elements by test ID or accessibility label, never by visible pile text.
- The React Compiler is on (`app.json`), so new components need no manual `memo`.

## 7. Phone layout

- Portrait only; `userInterfaceStyle` is automatic but the UI is always dark felt.
- `layout/card-layout.ts`: card width = (window width − 2 × 12 padding − 6 gap per column) ÷ columns, floored, clamped 44 to 104; height = width × 1.4. Generated levels use 4 to 6 columns; the dormant shipped levels use 5 to 7. This one size is used for every card and pile: tableau, waste, draw pile and foundation.
- Centred card words (`layout/card-label.ts`): `fitCardLabel` fits the word on a word card (`wordCardFontSize`) and the name on a category card (`categoryCardFontSize`: width ÷ 4.8, rounded, at least 9 points) before they are drawn, so a line never breaks inside a word. It estimates each word's width from a table of bold letter widths, measured on the bundled Droid Sans Bold, which runs wider than the phone's Roboto for most letters but narrower for a few (such as S, T, s and the hyphen), against the card width minus 4 points of padding and the 3-point selected border on each side. A label breaks only at a space or after its own hyphen. A word too wide at full size shrinks, down to 70%. A single word still too wide there goes back to full size and splits once at its hand-picked point in `layout/word-splits.ts`, with a hyphen at the end of the first line (`Screw-` over `driver`); a half that is still too wide shrinks again, down to 70%. An unlisted word only shrinks. A test checks that every word and category name in each bank fits every 4- to 6-column card on a 360- to 480-point-wide phone, so a new long word in the bank needs a split point. `npm run report:card-labels` redraws every label of both banks (an umlaut measured as its base letter) with Roboto's widths and kerning, as Android does, and lists the labels that break inside a word, get cut off or nearly fill their line, at font sizes 100%, 115% and 130%; it only reports and is never part of `npm test`.
- Tableau overlap: every covered card in a column, face-up or face-down, shows the same strip along its top (`tableauStripHeight` in `card-layout.ts`): one line of the word card font (`wordCardFontSize`: width ÷ 4.6, rounded, at least 9 points) at a line height of 1.25 × that size, rounded, plus a 3-point border above and below. `stackCardOffset` pulls each card up by the card height minus that strip. A covered face-up card leaves its centred word (and a category's kicker) out and writes the word or category name on one line in the strip instead (`topStripHeight` on `CardView`); a long word first shrinks to 80%, then ends in an ellipsis. VoiceOver labels do not change. The drag ghost uses the same strips and is lifted by one strip (`stackCardStep`) for each card above the grabbed one, so the grabbed card stays under the finger; while the cards above a card are being dragged it shows its normal centred word.
- Foundation slots are exactly one card in size, empty or filled, spread across the full screen width: the gaps between slots are equal and each outer slot sits half a gap from the screen edge (gap = (screen width − slots × card width) ÷ slots, rounded down to whole points and at least the 6-point column gap; the row is centered, so rounding leaves at most a point or two split between the edges). An active slot shows its category card with a gold progress badge (`2 / 5`) and no list of assigned words; VoiceOver reads the category and progress. The foundation and tableau scroll sideways if they ever overflow. The board scrolls vertically below the fixed pile row.
- Pile row: above the foundation, right-aligned, with the draw pile in the right corner and the waste pile to its left. The waste shows at most its newest three cards (`WASTE_VISIBLE_CARDS` in the selector); older cards are hidden, with no counter and no spoken count. The three fan out to the left: the oldest shown sits next to the draw pile and the top card is leftmost, so from the third draw on the top card always lands in the same spot. Playing the top card brings the next hidden card back beside the draw pile. Each covered card shows a strip down its right edge (`wasteStripWidth`: 38% of the card width, at least 22 points), and its word or category name runs down that strip, turned 90° clockwise, on one line (`wasteStripFontSize`, 11 to 14 points); the covered card leaves its horizontal word out, so none of it peeks into the strip. A long word first shrinks to 80%, then ends in an ellipsis. The rotated word is hidden from VoiceOver, so card labels do not change, and while the card above it is being dragged the card shows its normal horizontal word instead. The fan is at most about two card widths wide (`wasteFanWidth` in `card-layout.ts`, tested to fit beside the draw pile), so it never scrolls.
- Screens use `SafeAreaView` with `edges={['top', 'bottom']}`. Tests fake a 390 × 844 frame with 47/34 insets.
- No local emulator: layout changes need a check on the physical Android phone in Expo Go.

## 8. Presentation tests

Run `npm run test:presentation` while working (`test:components` for UI only); see the suite table in AGENTS.md.

- `tests/presentation/` — pure selectors, models, layout, strings, haptics, drop zones. Use fixtures from `@tests/support/fixtures/` (`levels.ts`, `engine.ts`) and real domain `validateGameAction` + `gameReducer` to build states.
- `tests/presentation/ui/` — RNTL 14: `await render(...)`, `screen`, `userEvent`, `within`, `waitFor`. Wrap screens in `TestSafeArea` (`@tests/support/ui/test-utils`), which also provides the gesture root.
- Services: `makeServices(levels, save)` and `makeWrapper(services)` from `@tests/support/ui/test-services`, backed by the in-memory fakes. Hooks: `renderHook(() => useGame(id), { wrapper })`.
- Mocks: `expo-router` (push, replace, `useFocusEffect`) per test file; `useReducedMotion` to force instant motion; `expo-haptics`, `expo-audio`, AsyncStorage and Worklets are mocked in `tests/support/setup.ts`.
- Drag: pass a fake `drag.measure` to `GameView` (`dragMeasure` to `GameScreen`) that returns rects by test ID, then drive gestures with `fireGestureHandler(getByGestureTestId('drag-card-<id>'), ...)`.
- Query by test IDs (`tableau-column-N`, `tableau-card-<id>`, `foundation-slot-N`, `game-loading`, `game-error`, `confirm-modal-confirm`) or accessibility label and role. Give new interactive elements a `testID`, `accessibilityRole` and label.
- Folders under `tests/presentation/ui/`: `game/` flows, celebration, haptics and New level; `board/` cards, destinations, accessibility and motion; `drag/`; `difficulty-picker/`; `custom-settings/`; `options/`; `level-select/`. A new feature gets a file in the matching folder; a new folder goes in the AGENTS.md suite table.

## 9. 3D board (`src/presentation/board3d/`)

The second look of the board (`docs/game-rules.md` §12.6, ADR-0017). `GameView` takes `boardStyle` from `GameScreen`, which resolves it with `hooks/use-board-style.ts` (the Board setting, Reduce Motion and the screen reader, through the pure `resolveBoardStyle` in `board-style.ts`). With `3d`, `GameView` renders `Board3DView` in place of the pile row and the board ScrollView; header, banners and action bar come from the same shell, and `GameScreen` mounts the modals and overlays for both.

- `board-layout.ts` — `layoutBoard(viewModel, width)`: every card's rect, face text and strip, plus the column, slot and draw-pile rects, in board points (the classic layout of §7, unscrolled). Pure.
- `board-camera.ts` — `frameBoard` builds the top-down `PerspectiveCamera` that fits the board into the viewport; `screenToBoard` turns a touch into a table point. Three.js math only.
- `hit-test.ts` — `hitTest(point, layout)` returns the card, column, slot or draw pile under a table point; `dropZonesOf(layout)` feeds the shared `findDropTarget` (§5).
- `layout-diff.ts` — `diffLayouts(previous, next)`: cards that moved, flipped or left the board, which start flights, flips and bursts.
- `motion.ts` — pure curves: the flight arc and spin, the landing squash, the camera shake and particle paths.
- `board-scene.ts` and its parts — the Three.js scene. `board-scene.ts` keeps the card entries, `sync`, carry, release and the frame update; `arena.ts` is the toy-box arena, `card-kit.ts` the toon card shapes, materials, deck and place markers, `card-face.ts` the words on a face, `card-pose.ts` one card's flight, landing, flip and carry, `effects.ts` the dust puffs, confetti and camera shake. `word-mesh.ts` makes word meshes from `@/assets/fonts/droid-sans-bold.typeface.json` (Apache 2.0, NOTICE beside it). They build plain Three.js objects, so Jest tests them without GL. Each scene owns its materials and its word-mesh cache and frees them in `dispose()`, so two scenes (leaving a game and entering another, or switching Board style) share no GPU object. `isIdle()` is true when nothing moves.
- `gl-renderer.ts` — the only GL code: a `WebGLRenderer` on the expo-gl context, `endFrameEXP` after each frame. It hides the global `WebGLRenderingContext` while three takes a WebGL 2 context, because Expo Go builds with expo-gl before 58.0.4 mark that context as WebGL 1.
- `board-3d-view.tsx` — the `GLView`, the render loop, a tap and a pan gesture (test IDs `board3d-tap`, `board3d-pan`) wired to the same callbacks as the classic board, and the frame-rate counter, shown when the `showFps` prop is true (`GameScreen` passes `useServices().devToolsEnabled`). The loop sleeps when the scene is idle and wakes on every change (a new layout, a carry, a release, a burst, a new region, return to the foreground); it keeps ticking while the counter shows, and always stops while the app is not active. A drag ends when the app leaves the foreground, when `dragBlocked` turns true or `dragResetKey` changes, and taps are ignored while blocked. After a drop that moved the cards, they stay in hand until the scene shows the new layout, then fly straight to their places; any other drop result sends them back at once. A release is aimed with `aimDrop` (`board-layout.ts` columns and slots carry `legal`, `dropZonesOf` passes it on), with the pan velocity turned into table direction.
- Tests: pure modules in `tests/presentation/board3d/`, the component in `tests/presentation/ui/board3d/`. A component test drives the gestures with points from `layoutBoard` and `frameBoard`.
