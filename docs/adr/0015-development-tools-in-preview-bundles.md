# ADR-0015: Development tools are also on in preview bundles that set `EXPO_PUBLIC_DEV_TOOLS=1`

- **Status:** Superseded by ADR-0040
- **Decided:** 2026-12-11, by Erik (the Android previews plan, and his go for the dev-tools step)
- **Origin:** PR #51
- **Bounded context:** Presentation, Delivery workflow

## Context

The app is tested in Expo Go on an Android phone (ADR-0013). The preview workflow publishes each pull request as an EAS Update bundle. A bundle is a release bundle, so `__DEV__` is false in it. Without a change, the Custom settings, the Options screen and option saving would be hidden in exactly the builds under test. Tuning has to reach the phone without a dev server or a native build, and a store build must still ship the defaults (ADR-0011).

## Decision

- The development tools are the Custom settings, the Options screen and option saving. They are on when `devToolsEnabled()` is true: `__DEV__` is true, or `EXPO_PUBLIC_DEV_TOOLS` is `'1'` when the bundle is built.
- Only the preview workflow sets `EXPO_PUBLIC_DEV_TOOLS=1`. A store build never sets it, so it hides the tools and keeps the defaults.
- The switch is fixed when the bundle is built. Nothing reads it from storage, a player setting or a screen.
- Each development route, the Custom button and the option-saving default read `devToolsEnabled()`. None of them reads `__DEV__` for these.
- This replaces only the `__DEV__` gate of ADR-0011. The rest of ADR-0011 still stands: one `OptionsStore`, read when work starts and never at import. Player settings stay outside it (ADR-0012).

## Consequences

- A new development-only screen, row or option gate calls `devToolsEnabled()`, not `__DEV__`.
- Do not set `EXPO_PUBLIC_DEV_TOOLS` for a store build. A preview bundle carries the tools, so it is for testing only.
- Do not add a second switch for the same screens. Changing the gate means changing `devToolsEnabled()` and this ADR.

## Rules

- `docs/game-rules.md` §12 (intro), §12.1, §12.3 and §12.4; `docs/level-format.md` §8; `docs/generation.md` §2.1.
