import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path, Rect as SvgRect } from 'react-native-svg';
import { arrowOf, conePath, releaseKind } from '../drag/aim-geometry';
import type { ViewRef } from '../drag/drag-context';
import type { Rect } from '../drag/drop-zones';
import type { AimReport } from '../drag/throw-aim';
import { useStrings } from '../i18n/strings-context';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';

export type ThrowOverlayProps = {
  /** The last release, or `null` to draw nothing. */
  readonly report: AimReport | null;
  readonly measure?: (ref: ViewRef) => Promise<Rect | null>;
};

const measureInWindow = (ref: ViewRef): Promise<Rect | null> =>
  new Promise((resolve) => {
    const node = ref.current;
    if (!node) {
      resolve(null);
      return;
    }
    node.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });

/**
 * The Throw lab's picture of the last release, drawn over the table: the velocity arrow and its
 * speed, the aim cone of a fast release, the piles that competed and the one chosen. It takes no
 * touches.
 */
export function ThrowOverlay({ report, measure = measureInWindow }: ThrowOverlayProps) {
  const ref: ViewRef = useRef(null);
  const [origin, setOrigin] = useState<Rect | null>(null);
  const styles = useThemedStyles(makeStyles);

  // The report is in window coordinates; the overlay draws in its own.
  useEffect(() => {
    if (report === null) return undefined;
    let current = true;
    void measure(ref).then((rect) => {
      if (current) setOrigin(rect);
    });
    return () => {
      current = false;
    };
  }, [report, measure]);

  return (
    <View
      ref={ref}
      collapsable={false}
      pointerEvents="none"
      testID="throw-overlay-layer"
      style={StyleSheet.absoluteFill}
    >
      {report === null || origin === null ? null : (
        <View testID="throw-overlay" style={styles.fill}>
          <Drawing report={report} origin={origin} />
        </View>
      )}
    </View>
  );
}

function Drawing({ report, origin }: { readonly report: AimReport; readonly origin: Rect }) {
  const strings = useStrings().throwLab;
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const local = { x: report.point.x - origin.x, y: report.point.y - origin.y };
  const arrow = arrowOf(local, report.velocity);
  const chosen = report.aim.destination;
  const color = theme.colors.accent;

  return (
    <>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        {report.fast ? (
          <Path
            testID="throw-overlay-cone"
            d={conePath(local, report.velocity, report.coneDegrees)}
            fill={color}
            fillOpacity={0.18}
          />
        ) : null}
        {report.candidates.map(({ destination, rect }) => {
          const picked = chosen !== null && JSON.stringify(destination) === JSON.stringify(chosen);
          return (
            <SvgRect
              key={JSON.stringify(destination)}
              testID={picked ? 'throw-overlay-chosen' : 'throw-overlay-candidate'}
              x={rect.x - origin.x}
              y={rect.y - origin.y}
              width={rect.width}
              height={rect.height}
              stroke={color}
              strokeWidth={picked ? 5 : 2}
              fill={color}
              fillOpacity={picked ? 0.3 : 0}
            />
          );
        })}
        {arrow === null
          ? null
          : [arrow.from, ...arrow.head].map((end, index) => (
              <Line
                key={index}
                x1={arrow.to.x}
                y1={arrow.to.y}
                x2={end.x}
                y2={end.y}
                stroke={color}
                strokeWidth={4}
                strokeLinecap="round"
              />
            ))}
      </Svg>
      <Text testID="throw-overlay-kind" style={[styles.badge, styles.kind]}>
        {strings.release[releaseKind(report)]}
      </Text>
      <Text
        testID="throw-overlay-speed"
        style={[
          styles.badge,
          { left: (arrow?.to.x ?? local.x) + spacing.sm, top: arrow?.to.y ?? local.y },
        ]}
      >
        {strings.speed(Math.round(report.speed))}
      </Text>
    </>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    fill: {
      flex: 1,
    },
    badge: {
      position: 'absolute',
      color: theme.colors.bannerText,
      backgroundColor: theme.colors.banner,
      borderRadius: theme.radii.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      overflow: 'hidden',
      fontSize: 13,
      ...theme.fonts.bold,
    },
    kind: {
      alignSelf: 'center',
      top: 80,
    },
  });
