import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/** Where the floor meets the sky. On a phone it lies behind the foundation row. */
const HORIZON = 292;
/** The middle of the game screen, which sees the right three quarters of the art. */
const CENTER = 325;

/** The perspective grid: rays that spread from the horizon, and cross lines that thin out. */
const GRID = [
  ...[-9, -8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(
    (ray) => `M${CENTER + ray * 26} ${HORIZON} L${CENTER + ray * 210} 844`,
  ),
  ...[297, 304, 314, 328, 348, 377, 418, 476, 558, 672].map((y) => `M0 ${y} H520`),
].join(' ');

/** Light strips in the floor near the bottom corners. */
const STRIPS = 'M0 735 H164 L94 819 M0 819 H225 M520 735 H486 L520 776 M425 819 H520';

const STARS: readonly (readonly [number, number, number])[] = [
  [24, 40, 1],
  [70, 92, 1.3],
  [118, 30, 1],
  [196, 58, 0.9],
  [250, 104, 1.2],
  [292, 44, 0.9],
  [304, 148, 1.4],
  [338, 88, 0.9],
  [366, 178, 1],
  [402, 60, 1.2],
  [438, 132, 0.9],
  [470, 36, 1],
  [498, 104, 1.3],
];

/**
 * The Neon Horizon backdrop: a night sky with a planet and mountains, a glowing horizon and a grid
 * floor. Like the meadow it is 520 wide for a 390-wide screen, because `PanningBackground` is a
 * third of a screen wider than the screen: the start screen sees the left three quarters, every
 * other screen the right three quarters. The gradient ids are unique to each mount (on the web,
 * ids are page-wide).
 */
export function NeonHorizonBackground() {
  const uid = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const sky = `neon-sky-${uid}`;
  const planet = `neon-planet-${uid}`;
  const rim = `neon-rim-${uid}`;
  const floor = `neon-floor-${uid}`;
  const grid = `neon-grid-${uid}`;
  const glow = `neon-glow-${uid}`;
  return (
    <View
      pointerEvents="none"
      testID="theme-background-neon-horizon"
      style={StyleSheet.absoluteFill}
    >
      <Svg width="100%" height="100%" viewBox="0 0 520 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#060A45" />
            <Stop offset="0.4" stopColor="#17148C" />
            <Stop offset="0.72" stopColor="#5A22BE" />
            <Stop offset="0.93" stopColor="#C63BDD" />
            <Stop offset="1" stopColor="#FF7AE6" />
          </LinearGradient>
          <LinearGradient id={planet} x1="0.7" y1="0" x2="0.4" y2="1">
            <Stop offset="0" stopColor="#4A86FF" />
            <Stop offset="0.3" stopColor="#2A4FD8" />
            <Stop offset="0.65" stopColor="#4A2BC0" stopOpacity={0.9} />
            <Stop offset="1" stopColor="#A034D0" stopOpacity={0.2} />
          </LinearGradient>
          <LinearGradient id={rim} x1="0.75" y1="0" x2="0.35" y2="0.8">
            <Stop offset="0" stopColor="#8FC2FF" stopOpacity={0.95} />
            <Stop offset="1" stopColor="#8FC2FF" stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id={floor} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#2238D6" />
            <Stop offset="0.14" stopColor="#0F1E96" />
            <Stop offset="0.5" stopColor="#080C52" />
            <Stop offset="1" stopColor="#210B70" />
          </LinearGradient>
          <LinearGradient
            id={grid}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1={HORIZON}
            x2="0"
            y2="844"
          >
            <Stop offset="0" stopColor="#4FA8FF" stopOpacity={0.75} />
            <Stop offset="0.3" stopColor="#2F7BFF" stopOpacity={0.4} />
            <Stop offset="1" stopColor="#2F6BFF" stopOpacity={0.22} />
          </LinearGradient>
          <LinearGradient id={glow} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FF4FD8" stopOpacity={0} />
            <Stop offset="0.5" stopColor="#FF6BE0" stopOpacity={0.75} />
            <Stop offset="1" stopColor="#FF4FD8" stopOpacity={0} />
          </LinearGradient>
        </Defs>

        <Rect x="0" y="0" width="520" height={HORIZON} fill={`url(#${sky})`} />
        <G fill="#CFE0FF">
          {STARS.map(([x, y, r]) => (
            <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
          ))}
        </G>

        <Circle cx={130} cy={236} r={148} fill={`url(#${planet})`} />
        <Circle cx={130} cy={236} r={147} fill="none" stroke={`url(#${rim})`} strokeWidth={2} />
        <G fill="#1B2FA8" opacity={0.22}>
          <Ellipse cx={176} cy={132} rx={34} ry={9} />
          <Ellipse cx={204} cy={150} rx={22} ry={7} />
          <Ellipse cx={92} cy={142} rx={30} ry={8} />
          <Ellipse cx={126} cy={166} rx={40} ry={8} />
          <Ellipse cx={222} cy={186} rx={18} ry={6} />
          <Ellipse cx={58} cy={184} rx={26} ry={7} />
        </G>

        <Path
          d="M0 262 L38 246 L74 258 L112 240 L150 254 L196 244 L238 262 L284 258 L330 272 L372 262 L412 268 L452 250 L488 256 L520 246 V292 H0 Z"
          fill="#5A25B4"
        />
        <Path
          d="M0 246 L22 232 L44 244 L70 222 L98 246 L126 230 L148 238 L172 211 L196 236 L208 232 L236 254 L250 252 L286 274 L332 288 L380 284 L420 270 L446 274 L482 254 L504 258 L520 252 V292 H0 Z"
          fill="#1C1272"
        />
        <Path d="M172 211 L196 236 L208 232 L236 254 L204 262 L186 240 Z" fill="#2C1C92" />
        <Path d="M70 222 L98 246 L112 262 L86 250 Z" fill="#2C1C92" />

        <Rect x="0" y={HORIZON} width="520" height="552" fill={`url(#${floor})`} />
        <Path d={GRID} fill="none" stroke={`url(#${grid})`} strokeWidth={1} />
        <Rect x="0" y={HORIZON - 26} width="520" height="52" fill={`url(#${glow})`} />
        <Rect x="0" y={HORIZON - 1.25} width="520" height="2.5" fill="#FFB0F2" />

        <G fill="none" strokeLinecap="round" strokeLinejoin="round">
          <Path d={STRIPS} stroke="#D02BFF" strokeWidth={16} opacity={0.14} />
          <Path d={STRIPS} stroke="#E040FF" strokeWidth={9} opacity={0.3} />
          <Path d={STRIPS} stroke="#FF8CF5" strokeWidth={3.5} />
        </G>
      </Svg>
    </View>
  );
}
