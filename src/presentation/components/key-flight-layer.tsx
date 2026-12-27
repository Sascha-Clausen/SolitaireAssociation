import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import type { LockColor } from '@/domain/entities/lock';
import type { CardId } from '@/domain/value-objects/card-id';
import type { ViewRef } from '../drag/drag-context';
import type { Rect } from '../drag/drop-zones';
import { SymbolIcon } from '../icons/symbol-icon';
import { keyLandingPoint, LOCK_SHAPES } from '../layout/lock-mark';
import { useTheme } from '../themes';
import { useCardRects } from './card-rects';
import { useTableauStripOf } from './tableau-strip-context';

/** A key that was just collected, flying to its lock (`docs/game-rules.md` §13). */
export type KeyFlight = {
  readonly id: number;
  readonly keyCardId: CardId;
  readonly lockCardId: CardId;
  readonly color: LockColor;
  /** The lock is not its column's top, so the key lands on the mark on its strip. */
  readonly lockBuried: boolean;
};

export const KEY_FLIGHT_MS = 380;
const KEY_SIZE = 28;

export type KeyFlightLayerProps = {
  readonly flights: readonly KeyFlight[];
  /** A flight ended, or could not start; the owner drops it. */
  readonly onFlightDone: (id: number) => void;
};

/**
 * An overlay above the board that animates each collected key from its card to its lock. It
 * never takes a touch, and a flight whose cards are not both on screen is dropped silently.
 */
export function KeyFlightLayer({ flights, onFlightDone }: KeyFlightLayerProps) {
  const layerRef: ViewRef = useRef(null);
  return (
    <View ref={layerRef} collapsable={false} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {flights.map((flight) => (
        <KeyFlightView key={flight.id} flight={flight} layerRef={layerRef} onDone={onFlightDone} />
      ))}
    </View>
  );
}

type Path = { readonly from: { x: number; y: number }; readonly to: { x: number; y: number } };

const centerOf = (rect: Rect, layer: Rect) => ({
  x: rect.x + rect.width / 2 - layer.x,
  y: rect.y + rect.height / 2 - layer.y,
});

const landingOf = (rect: Rect, buried: boolean, layer: Rect, stripHeight: number) => {
  const point = keyLandingPoint(rect, buried, stripHeight);
  return { x: point.x - layer.x, y: point.y - layer.y };
};

function KeyFlightView({
  flight,
  layerRef,
  onDone,
}: {
  readonly flight: KeyFlight;
  readonly layerRef: ViewRef;
  readonly onDone: (id: number) => void;
}) {
  const theme = useTheme();
  const rects = useCardRects();
  const tableauStripOf = useTableauStripOf();
  const [path, setPath] = useState<Path | null>(null);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let current = true;
    void Promise.all([
      rects.measureView(layerRef),
      rects.measure(flight.keyCardId),
      rects.measure(flight.lockCardId),
    ]).then(([layerRect, keyRect, lockRect]) => {
      if (!current) {
        return;
      }
      if (layerRect === null || keyRect === null || lockRect === null) {
        onDone(flight.id);
        return;
      }
      setPath({
        from: centerOf(keyRect, layerRect),
        to: landingOf(lockRect, flight.lockBuried, layerRect, tableauStripOf(lockRect.width)),
      });
      Animated.timing(progress, {
        toValue: 1,
        duration: KEY_FLIGHT_MS,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          onDone(flight.id);
        }
      });
    });
    return () => {
      current = false;
    };
  }, [flight, layerRef, rects, progress, onDone, tableauStripOf]);

  if (path === null) {
    return null;
  }

  const color = theme.locks[flight.color];
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [path.from.x - KEY_SIZE / 2, path.to.x - KEY_SIZE / 2],
  });
  const translateY = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [
      path.from.y - KEY_SIZE / 2,
      (path.from.y + path.to.y) / 2 - 24,
      path.to.y - KEY_SIZE / 2,
    ],
  });
  const scale = progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.35, 0.8] });
  const opacity = progress.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] });

  return (
    <Animated.View
      testID={`key-flight-${flight.keyCardId}`}
      style={[
        styles.key,
        {
          backgroundColor: theme.colors.lockMarkBackdrop,
          opacity,
          transform: [{ translateX }, { translateY }, { scale }],
        },
      ]}
    >
      <SymbolIcon
        android="key"
        ios="key.fill"
        size={KEY_SIZE - 8}
        color={color}
        fallback={<Text style={{ color }}>🔑</Text>}
      />
      <Text style={[styles.shape, { color }]}>{LOCK_SHAPES[flight.color]}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  key: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: KEY_SIZE,
    minWidth: KEY_SIZE,
    paddingHorizontal: 4,
    borderRadius: KEY_SIZE / 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  shape: {
    fontSize: 12,
  },
});
