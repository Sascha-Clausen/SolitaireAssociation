import type { ImageSourcePropType } from 'react-native';

/** Tiled textures, repeated with `resizeMode="repeat"` so a whole surface costs one image. */
export const textures = {
  /** A faint dot every 7 points, laid over the felt colour. */
  feltDots: require('@/assets/textures/felt-dots.png') as ImageSourcePropType,
  /** Blueberry polka dots every 10 points, laid over the card back colour. */
  cardBackDots: require('@/assets/textures/card-back-dots.png') as ImageSourcePropType,
} as const;
