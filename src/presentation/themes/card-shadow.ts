import type { BoxShadowValue, ViewStyle } from 'react-native';

/** The wide, light shadow under a card. `CARD_SHADOW_ROOM` is the space it needs around the card. */
export const softShadow = (color: string): BoxShadowValue => ({
  offsetX: 0,
  offsetY: 3,
  blurRadius: 12,
  color,
});

/** A `boxShadow`, not `elevation`, so Android and iOS draw the same shadow. */
export const softCardShadow = (color: string): ViewStyle => ({ boxShadow: [softShadow(color)] });
