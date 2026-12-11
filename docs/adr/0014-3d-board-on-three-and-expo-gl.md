# ADR-0014: The 3D board is a second look of the board, drawn with Three.js on expo-gl in Expo Go

- **Status:** Accepted
- **Decided:** 2026-12-11, by Erik (the 3D action board interview)
- **Origin:** the 3D board spike PR
- **Bounded context:** Presentation, Platform

## Context

Erik wants a 3D board with camera moves, explosions and action, not a typical card-game look. The game is tested in Expo Go on an Android phone (ADR-0013), so only the native modules Expo Go bundles are available. `expo-gl` is one of them and runs Three.js. The React Native port of React Three Fiber is pre-alpha and warns about expo-gl speed, so it is not used. Motion can make some players unwell, and a GL canvas has no per-card screen-reader labels.

## Decision

- The 3D board is drawn with plain `three` on an `expo-gl` `GLView`. No React Three Fiber, no development build.
- It is a second look of the same board: it renders the same `GameViewModel` and builds the same actions through the same callbacks as the classic board (ADR-0010). It holds no rules and no game state.
- The classic board stays, unchanged, as the calm look. The **Board** player setting (Auto, 3D, Classic) picks one; Auto picks classic while Reduce Motion or a screen reader is on.
- Hit-testing turns a screen point into a point on the table and tests it against the board's own layout, in board points, so tap and drop never depend on GL picking.
- The scene graph, layout, camera, hit-test and motion curves are plain TypeScript and Three.js math, tested in Jest without GL. Only the renderer adapter needs a GL context.

## Consequences

- Effects never change the layout that hit-tests use: the camera shake and card flights are drawn, not hit.
- A new board feature needs both looks, or a stated reason why one look lacks it.
- If the spike shows Expo Go is too slow, a new ADR is needed to move to a development build (for example WebGPU) or back to a 2D board with effects.
- Three.js is ES modules only, so Jest maps `three` to its module build and compiles it.

## Rules

- `docs/game-rules.md` §5.6, §12.4 and §12.6; `docs/level-format.md` §10; `docs/ui.md` §9.
