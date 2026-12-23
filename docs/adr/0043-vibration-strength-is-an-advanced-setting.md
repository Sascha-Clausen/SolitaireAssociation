# ADR-0043: The vibration strength is an advanced setting

- **Status:** Accepted
- **Decided:** 2026-12-22, by Erik (SOL-20)
- **Origin:** PR #106
- **Bounded context:** Presentation

## Context

Players want weaker, stronger or no vibration. `expo-haptics` offers only fixed presets. A true strength from 0 to 100% needs a native module, which would end testing and previews in Expo Go (ADR-0013). On Android the success and warning presets are weaker than a heavy impact, so a strong move would feel stronger than completing a category.

## Decision

- The vibration strength is one advanced setting with the presets Off, Light, Medium and Strong. There is no slider.
- One level applies to all four haptics: select, move, success and warning.
- Light is the default and vibrates as the game did before the setting.
- At Strong, success and warning are two Heavy impacts, with a longer gap for warning, in place of the notification presets.
- The strength is independent of the Sound switch.
- This replaces only "Haptics are unchanged and have no switch" of ADR-0012.

## Consequences

- A new haptic takes the strength and needs a mapping for every level.
- The strength is read at the moment of the vibration, never kept as a copy.
- A finer scale needs a native module and a new ADR.

## Rules

`docs/game-rules.md` §12.4 and §12.5; `docs/level-format.md` §8.
