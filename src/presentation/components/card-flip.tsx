import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

export type CardFlipProps = {
  /** 0 shows the back, 1 the face, unless `reversed`. */
  readonly progress: SharedValue<number>;
  /** Turns from the face to the back as `progress` goes from 0 to 1. */
  readonly reversed?: boolean;
  readonly cardWidth: number;
  readonly back: ReactNode;
  readonly face: ReactNode;
  readonly backTestID?: string;
  readonly faceTestID?: string;
};

/** How strong the turn's perspective is, in card widths; smaller is stronger. */
const PERSPECTIVE_WIDTHS = 8;

/**
 * A card turning over about its vertical middle. Two sides swap on the edge, because Android draws
 * a hidden backface unreliably.
 */
export function CardFlip({
  progress,
  reversed = false,
  cardWidth,
  back,
  face,
  backTestID,
  faceTestID,
}: CardFlipProps) {
  const perspective = cardWidth * PERSPECTIVE_WIDTHS;
  const backStyle = useAnimatedStyle(() => {
    const turned = reversed ? 1 - progress.get() : progress.get();
    const showsFace = turned >= 0.5;
    return {
      opacity: showsFace ? 0 : 1,
      transform: [{ perspective }, { rotateY: `${showsFace ? -90 : -180 * turned}deg` }],
    };
  });
  const faceStyle = useAnimatedStyle(() => {
    const turned = reversed ? 1 - progress.get() : progress.get();
    const showsFace = turned >= 0.5;
    return {
      opacity: showsFace ? 1 : 0,
      transform: [{ perspective }, { rotateY: `${showsFace ? 180 - 180 * turned : 90}deg` }],
    };
  });

  return (
    <>
      <Animated.View testID={backTestID} style={[styles.side, backStyle]}>
        {back}
      </Animated.View>
      <Animated.View testID={faceTestID} style={[styles.side, faceStyle]}>
        {face}
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  side: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
