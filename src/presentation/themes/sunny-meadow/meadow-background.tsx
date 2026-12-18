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
 * sharp on every screen; `slice` keeps it filling its parent at any aspect ratio. The parent is a
 * third of a screen wider than the screen (`PanningBackground`), so the art is 520 wide instead of
 * 390 and its hills, clouds and flowers continue across the whole width: the screen sees the left
 * three quarters at the start screen and the right three quarters everywhere else. The gradient
 * ids are unique to each mount (on the web, ids are page-wide).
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
      <Svg width="100%" height="100%" viewBox="0 0 520 844" preserveAspectRatio="xMidYMid slice">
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
        <Rect x="0" y="0" width="520" height="844" fill={`url(#${sky})`} />
        <Cloud x={40} y={150} s={0.9} />
        <Cloud x={330} y={96} s={0.7} />
        <Cloud x={250} y={250} s={0.55} />
        <Cloud x={450} y={175} s={0.8} />
        <Cloud x={150} y={60} s={0.6} />
        <Cloud x={500} y={265} s={0.5} />
        <Path
          d="M0 300 C30 280 50 290 70 285 C95 270 120 290 140 282 C170 268 190 288 215 280 C240 268 265 286 290 279 C320 266 350 284 390 276 C420 268 450 286 480 279 C500 273 512 279 520 276 L520 340 L0 340 Z"
          fill="#3F9A45"
        />
        <Path
          d="M0 318 C60 300 120 312 195 306 C270 300 330 312 390 302 C430 295 470 308 520 300 L520 844 L0 844 Z"
          fill={`url(#${grass})`}
        />
        <Path
          d="M0 640 C90 610 180 630 260 618 C320 608 360 615 390 610 C430 604 480 622 520 614 L520 844 L0 844 Z"
          fill="#3E9A3A"
          opacity={0.55}
        />
        <Ellipse cx={330} cy={790} rx={46} ry={20} fill="#B8B2A6" />
        <Ellipse cx={322} cy={784} rx={30} ry={10} fill="#D2CCC0" />
        <Ellipse cx={462} cy={812} rx={26} ry={12} fill="#B8B2A6" />
        <Ellipse cx={456} cy={808} rx={16} ry={6} fill="#D2CCC0" />
        <Path d="M0 844 C10 790 30 770 42 760 C40 790 34 820 30 844 Z" fill="#2E7D32" />
        <Path d="M20 844 C40 800 70 790 86 786 C76 810 64 830 60 844 Z" fill="#358C38" />
        <Path d="M215 844 C225 812 245 800 262 796 C256 816 250 832 248 844 Z" fill="#358C38" />
        <Path d="M482 844 C492 806 510 792 520 786 L520 844 Z" fill="#2E7D32" />
        <Flower x={22} y={770} r={5} petal="#FFFFFF" />
        <Flower x={68} y={808} r={6} petal="#FFFFFF" />
        <Flower x={150} y={700} r={4} petal="#FFF6C9" />
        <Flower x={372} y={760} r={5} petal="#FFFFFF" />
        <Flower x={268} y={818} r={4} petal="#FFF6C9" />
        <Flower x={110} y={826} r={3.5} petal="#FFFFFF" />
        <Flower x={196} y={782} r={4.5} petal="#FFFFFF" />
        <Flower x={420} y={738} r={5} petal="#FFF6C9" />
        <Flower x={398} y={822} r={4} petal="#FFFFFF" />
        <Flower x={500} y={760} r={4.5} petal="#FFFFFF" />
        <Flower x={338} y={690} r={4} petal="#FFFFFF" />
      </Svg>
    </View>
  );
}
