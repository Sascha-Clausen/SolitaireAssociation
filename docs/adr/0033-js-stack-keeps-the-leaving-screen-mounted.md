# ADR-0033: The JavaScript stack keeps the leaving screen on screen until its slide ends

- **Status:** Amended by ADR-0042
- **Decided:** 2026-12-20, by Erik
- **Origin:** SOL-56
- **Bounded context:** Presentation

## Context

ADR-0028 slides every screen with the native stack's `slide_from_right` over one panning background. On Android, Back made the leaving screen's buttons, cards and text vanish at once, and only then did the start screen slide in and the background pan. The cause is in the native stack (react-native-screens, New Architecture): Back removes the route from the navigation state, React removes the screen's views in one batch, children first and the screen last, and the library has to catch that batch to keep the leaving screen drawn. When it misses, an empty screen slides out. The empty slide-out is invisible here because the screens are transparent for the pan (ADR-0028). Opening removes nothing, so the slide in was right. This is a known bug (react-native-screens #1685, react-navigation #11226) and shows in Expo Go in particular.

## Decision

- The root layout uses `Stack` from `expo-router/js-stack`, not from `expo-router`. The JavaScript stack keeps the leaving screen mounted until its animation has finished, so its content stays visible until it is off screen.
- The slide is ours, in `src/presentation/navigation/screen-transition.ts`: the entering screen moves in by one screen width from the right, the screen below leaves by one full width to the left, and Back is the exact reverse (one interpolator drives both directions). It takes `PAN_DURATION_MS` (400 ms) to open and to close, with the easing of the background pan (`SLIDE_EASING`), so screens and background stay in step.
- Cards are transparent and draw no overlay, no shadow and no fade, and the previous screen stays rendered (`detachPreviousScreen: false`), so the shared background still shows through (ADR-0028).
- Next level and New level keep a replace with no slide: the new game has `animation: 'none'` while the `replaced` route parameter is set, cleared on the game route's `transitionEnd`. Back with no history still replaces with the start screen entering as a pop (`animationTypeForReplace: 'pop'`).
- The animation still runs on the native driver; only the stack's bookkeeping is in JavaScript.

## Consequences

- Do not go back to the native stack for these screens without a new ADR: the vanishing content comes back.
- A new route inherits the slide from the layout's `screenOptions`; a route that must not slide sets `animation: 'none'`.
- Jest has no Android renderer and turns animations into instant ones, so `tests/presentation/ui/routes/back-transition.test.tsx` drives the real stack with JavaScript-driven animations on a fake clock and pins the cause: the leaving screen stays mounted until its slide ends.
- This amends ADR-0028 (how screens slide, the stack's default animation for a replaced game). The pan, its depth rule and the transparent screens stand.

## Rules

`docs/game-rules.md` §12.8; `docs/ui.md` §2.
