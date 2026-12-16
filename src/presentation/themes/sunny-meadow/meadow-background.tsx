import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/** A flower: five round petals around a yellow middle. */
function Flower({ x, y, r, petal }: { x: number; y: number; r: number; petal: string }) {
  const petals = [0, 72, 144, 216, 288].map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return (
      <Circle
        key={deg}
        cx={x + Math.cos(rad) * r}
        cy={y + Math.sin(rad) * r}
        r={r * 0.85}
        fill={petal}
      />
    );
  });
  return (
    <G>
      {petals}
      <Circle cx={x} cy={y} r={r * 0.7} fill="#FFC928" />
    </G>
  );
}

/** A soft cloud built from overlapping circles. */
function Cloud({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <G opacity={0.92}>
      <Ellipse cx={x} cy={y + 8 * s} rx={46 * s} ry={14 * s} fill="#FFFFFF" />
      <Circle cx={x - 18 * s} cy={y} r={16 * s} fill="#FFFFFF" />
      <Circle cx={x + 6 * s} cy={y - 8 * s} r={22 * s} fill="#FFFFFF" />
      <Circle cx={x + 28 * s} cy={y + 2 * s} r={14 * s} fill="#FFFFFF" />
    </G>
  );
}

/**
 * The Sunny Meadow backdrop: a blue sky with clouds, a far tree line, rolling grass and a few
 * flowers and leaves along the bottom. Drawn as vectors, so it needs no image file and stays
 * sharp on every screen; `slice` keeps it filling the screen at any aspect ratio. Each screen
 * draws its own copy, so the gradient ids are unique to the copy (on the web, ids are page-wide).
 */
export function MeadowBackground() {
  const uid = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const sky = `meadow-sky-${uid}`;
  const grass = `meadow-grass-${uid}`;
  return (
    <View
      pointerEvents="none"
      testID="theme-background-sunny-meadow"
      style={StyleSheet.absoluteFill}
    >
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#2F8EE6" />
            <Stop offset="0.6" stopColor="#7CC3F7" />
            <Stop offset="1" stopColor="#CDEBFF" />
          </LinearGradient>
          <LinearGradient id={grass} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#7CCB52" />
            <Stop offset="0.45" stopColor="#56B044" />
            <Stop offset="1" stopColor="#3A9137" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="390" height="844" fill={`url(#${sky})`} />
        <Cloud x={40} y={150} s={0.9} />
        <Cloud x={330} y={96} s={0.7} />
        <Cloud x={250} y={250} s={0.55} />
        <Path
          d="M0 300 C30 280 50 290 70 285 C95 270 120 290 140 282 C170 268 190 288 215 280 C240 268 265 286 290 279 C320 266 350 284 390 276 L390 340 L0 340 Z"
          fill="#3F9A45"
        />
        <Path
          d="M0 318 C60 300 120 312 195 306 C270 300 330 312 390 302 L390 844 L0 844 Z"
          fill={`url(#${grass})`}
        />
        <Path
          d="M0 640 C90 610 180 630 260 618 C320 608 360 615 390 610 L390 844 L0 844 Z"
          fill="#3E9A3A"
          opacity={0.55}
        />
        <Ellipse cx={330} cy={790} rx={46} ry={20} fill="#B8B2A6" />
        <Ellipse cx={322} cy={784} rx={30} ry={10} fill="#D2CCC0" />
        <Path d="M0 844 C10 790 30 770 42 760 C40 790 34 820 30 844 Z" fill="#2E7D32" />
        <Path d="M20 844 C40 800 70 790 86 786 C76 810 64 830 60 844 Z" fill="#358C38" />
        <Path d="M352 844 C362 806 380 792 390 786 L390 844 Z" fill="#2E7D32" />
        <Flower x={22} y={770} r={5} petal="#FFFFFF" />
        <Flower x={68} y={808} r={6} petal="#FFFFFF" />
        <Flower x={150} y={700} r={4} petal="#FFF6C9" />
        <Flower x={372} y={760} r={5} petal="#FFFFFF" />
        <Flower x={268} y={818} r={4} petal="#FFF6C9" />
        <Flower x={110} y={826} r={3.5} petal="#FFFFFF" />
      </Svg>
    </View>
  );
}
