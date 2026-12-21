import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import type { WordTurnGeometry } from '../layout/word-turn';

/** What the face of a turning card needs: the progress and how to reach the strip from here. */
export type FaceTurn = {
  /** 0 is the word in the strip, 1 the word on the face. */
  readonly progress: SharedValue<number>;
  readonly offsetX: WordTurnGeometry['offsetX'];
  readonly faceScale: WordTurnGeometry['faceScale'];
};

/** The part of a turn in which the strip word fades out and the face word fades in. */
const CROSSFADE = [0.35, 0.65];
/** The part of a turn in which the full-face extras of a category card fade in. */
const EXTRAS_FADE = [0.5, 1];

type TurningStripProps = {
  readonly progress: SharedValue<number>;
  readonly offsetX: number;
  readonly stripScale: number;
  readonly style: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly children: ReactNode;
};

/** The strip of a covered waste card on its way to or from the card face. */
export function TurningStrip({
  progress,
  offsetX,
  stripScale,
  style,
  testID,
  children,
}: TurningStripProps) {
  const animated = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: interpolate(p, CROSSFADE, [1, 0], Extrapolation.CLAMP),
      transform: [
        { translateX: -offsetX * p },
        { rotate: `${90 * (1 - p)}deg` },
        { scale: 1 + (stripScale - 1) * p },
      ],
    };
  });
  return (
    <Animated.View testID={testID} pointerEvents="none" style={[style, animated]}>
      {children}
    </Animated.View>
  );
}

/** The centred label of a card face: a plain `Text` at rest, animated while the word turns. */
export function CardLabelText({ turn, ...props }: TextProps & { readonly turn?: FaceTurn }) {
  return turn ? <TurningLabelText {...props} turn={turn} /> : <Text {...props} />;
}

// Apart from `CardLabelText`, because the animated style is first computed when it mounts.
function TurningLabelText({ turn, style, ...props }: TextProps & { readonly turn: FaceTurn }) {
  const { progress, offsetX, faceScale } = turn;
  const animated = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: interpolate(p, CROSSFADE, [0, 1], Extrapolation.CLAMP),
      transform: [
        { translateX: offsetX * (1 - p) },
        { rotate: `${90 * (1 - p)}deg` },
        { scale: faceScale + (1 - faceScale) * p },
      ],
    };
  });
  return <Animated.Text {...props} style={[style, animated]} />;
}

type TurnFadeProps = {
  /** Without a turn, the children are returned unchanged. */
  readonly progress?: SharedValue<number>;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
};

/** Fades a part of the full face that the strip does not show. */
export function TurnFade({ progress, style, children }: TurnFadeProps) {
  return progress ? (
    <Fading progress={progress} style={style}>
      {children}
    </Fading>
  ) : (
    children
  );
}

function Fading({ progress, style, children }: TurnFadeProps & Pick<FaceTurn, 'progress'>) {
  const animated = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), EXTRAS_FADE, [0, 1], Extrapolation.CLAMP),
  }));
  return (
    <Animated.View pointerEvents="none" style={[style, animated]}>
      {children}
    </Animated.View>
  );
}
