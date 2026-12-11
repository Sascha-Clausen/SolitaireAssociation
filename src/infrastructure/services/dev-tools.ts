/**
 * Whether the development tools are on: the Custom settings, the Options screen and option
 * saving. They are on in a development build (`__DEV__`) and in a bundle built with
 * `EXPO_PUBLIC_DEV_TOOLS=1`, which only the preview workflow sets. A store build has neither,
 * so it uses the defaults. See ADR-0015.
 */
export function devToolsEnabled(): boolean {
  return __DEV__ || process.env.EXPO_PUBLIC_DEV_TOOLS === '1';
}
