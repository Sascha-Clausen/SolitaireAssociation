import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import type { WordTurnGeometry } from '../layout/word-turn';

/** What the two words of a turning card need: the progress and how to get between them. */
export type CardWordTurn = WordTurnGeometry & {
  /** 0 is the word in the strip, 1 the word on the face. */
  readonly progress: SharedValue<number>;
};

/** The part of a turn in which the full-face extras of a category card fade in. */
const EXTRAS_FADE = [0.5, 1];

type TurningStripProps = {
  readonly turn: CardWordTurn;
  readonly style: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly children: ReactNode;
};

/** The strip of a covered card on its way to or from the card face. */
export function TurningStrip({ turn, style, testID, children }: TurningStripProps) {
  const { progress, offsetX, offsetY, stripAngle, crossfade, stripScale } = turn;
  const animated = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: interpolate(p, crossfade, [1, 0], Extrapolation.CLAMP),
      transform: [
        { translateX: -offsetX * p },
        { translateY: -offsetY * p },
        { rotate: `${stripAngle * (1 - p)}deg` },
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

/**
 * The centred label of a card face: a plain `Text` at rest, animated while the word turns. The
 * phone's font size does not scale it: the fitted lines would no longer fit, and Android would
 * break them inside a word (ADR-0058).
 */
export function CardLabelText({ turn, ...props }: TextProps & { readonly turn?: CardWordTurn }) {
  return turn ? (
    <TurningLabelText {...props} allowFontScaling={false} turn={turn} />
  ) : (
    <Text {...props} allowFontScaling={false} />
  );
}

// Apart from `CardLabelText`, because the animated style is first computed when it mounts.
function TurningLabelText({ turn, style, ...props }: TextProps & { readonly turn: CardWordTurn }) {
  const { progress, offsetX, offsetY, stripAngle, crossfade, faceScale } = turn;
  const animated = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: interpolate(p, crossfade, [0, 1], Extrapolation.CLAMP),
      transform: [
        { translateX: offsetX * (1 - p) },
        { translateY: offsetY * (1 - p) },
        { rotate: `${stripAngle * (1 - p)}deg` },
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

function Fading({ progress, style, children }: TurnFadeProps & Pick<CardWordTurn, 'progress'>) {
  const animated = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), EXTRAS_FADE, [0, 1], Extrapolation.CLAMP),
  }));
  return (
    <Animated.View pointerEvents="none" style={[style, animated]}>
      {children}
    </Animated.View>
  );
}
