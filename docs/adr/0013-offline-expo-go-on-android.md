# ADR-0013: An offline app for an Expo Go phone, with no backend or third-party SDKs in the MVP

- **Status:** Accepted
- **Decided:** early phases; the device checks moved from an iPhone to an Android phone with PR #49 on 2026-12-11
- **Origin:** project start; PR #49
- **Bounded context:** Platform

## Context

The game is a personal, offline phone game built with Expo and tested in Expo Go on a physical phone. The development setup has no emulator or simulator, so a real phone is the only real test. Expo Go includes only the native modules it bundles. The device checks ran on an iPhone up to and including 2026-12-10, and on an Android phone from 2026-12-11.

## Decision

- The app is offline, with no backend and no account.
- The device checks run on a physical Android phone in Expo Go.
- No advertising, analytics or backend SDK is added in the MVP.
- `ios/` and `android/` are generated and never edited by hand. Native behaviour is configured in `app.json` and config plugins.
- A library with native code needs a development build unless Expo Go bundles it. EAS builds and store submission are deferred.

## Consequences

- Check a new library against Expo Go before adding it.
- Layout and sound changes need a check on the Android phone, listed in the PR body.
- VoiceOver does not announce move feedback on iOS (an open item in `docs/architecture.md` §3). Do not claim accessibility is complete until it is fixed.

## Rules

- `docs/architecture.md` §1 and §2; `AGENTS.md`, "Expo, native code, and EAS".
