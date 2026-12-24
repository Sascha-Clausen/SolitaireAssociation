import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { ViewRef } from '../drag/drag-context';
import { BURST_PIECES, burstPose, WIN_BURST_MS, type BurstPiece } from '../layout/win-burst-pose';
import type { Win } from '../models/win';
import { useTheme } from '../themes';
import { useBoardPlaces } from './card-rects';

export type WinBurstProps = {
  readonly win: Win;
  readonly cardWidth: number;
  /** The burst ended, or the slot could not be measured. */
  readonly onDone: (id: number) => void;
};

type Point = { readonly x: number; readonly y: number };

/** Small cards and confetti that fly out of the last category's slot and fall. It takes no touches. */
export function WinBurst({ win, cardWidth, onDone }: WinBurstProps) {
  const places = useBoardPlaces();
  const layerRef: ViewRef = useRef(null);
  const [origin, setOrigin] = useState<Point | null>(null);
  const progress = useSharedValue(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useLayoutEffect(() => {
    const layer = places.measureViewNow(layerRef);
    const slot = places.measureNow({ kind: 'slot', slotIndex: win.slotIndex });
    if (layer === null || slot === null) {
      done.current(win.id);
      return;
    }
    setOrigin({ x: slot.x + slot.width / 2 - layer.x, y: slot.y + slot.height / 2 - layer.y });
  }, [win, places]);

  const started = origin !== null;
  useEffect(() => {
    if (!started) {
      return;
    }
    const finish = () => done.current(win.id);
    progress.set(
      withDelay(
        win.delayMs,
        // The burst always plays (ADR-0025).
        withTiming(
          1,
          { duration: WIN_BURST_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never },
          (finished) => {
            'worklet';
            if (finished) scheduleOnRN(finish);
          },
        ),
        ReduceMotion.Never,
      ),
    );
  }, [started, win, progress]);

  return (
    <View ref={layerRef} collapsable={false} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {origin === null
        ? null
        : BURST_PIECES.map((piece, index) => (
            <Piece
              key={index}
              piece={piece}
              origin={origin}
              progress={progress}
              cardWidth={cardWidth}
            />
          ))}
    </View>
  );
}

type PieceProps = {
  readonly piece: BurstPiece;
  readonly origin: Point;
  readonly progress: SharedValue<number>;
  readonly cardWidth: number;
};

function Piece({ piece, origin, progress, cardWidth }: PieceProps) {
  const theme = useTheme();
  const width = piece.kind === 'card' ? Math.round(cardWidth * 0.34) : 8;
  const height = piece.kind === 'card' ? Math.round(width * 1.4) : 12;
  const style = useAnimatedStyle(() => {
    const { translateX, translateY, rotate, opacity } = burstPose(progress.get(), piece);
    // Nothing shows before the burst starts.
    return {
      opacity: progress.get() === 0 ? 0 : opacity,
      transform: [{ translateX }, { translateY }, { rotate: `${rotate}deg` }],
    };
  });
  return (
    <Animated.View
      testID="win-burst-piece"
      style={[
        styles.piece,
        {
          left: origin.x - width / 2,
          top: origin.y - height / 2,
          width,
          height,
          borderRadius: piece.kind === 'card' ? 3 : 2,
          backgroundColor: theme.colors.burst[piece.color % theme.colors.burst.length],
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  piece: {
    position: 'absolute',
  },
});
