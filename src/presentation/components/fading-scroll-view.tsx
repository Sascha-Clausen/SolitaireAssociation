import { useId, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export type FadingScrollViewProps = {
  readonly children: ReactNode;
  /** The color behind the content, which the bottom edge fades into. */
  readonly fadeColor: string;
  readonly contentContainerStyle?: StyleProp<ViewStyle>;
  readonly testID: string;
};

const FADE_HEIGHT = 56;
/** Less than this below the edge is not worth announcing. */
const HIDDEN_THRESHOLD = 8;

/** A scroll view whose bottom edge fades out while more content waits below it. */
export function FadingScrollView({
  children,
  fadeColor,
  contentContainerStyle,
  testID,
}: FadingScrollViewProps) {
  const [viewHeight, setViewHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [offset, setOffset] = useState(0);
  const gradient = `scroll-fade-${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  const moreBelow = viewHeight > 0 && contentHeight - viewHeight - offset > HIDDEN_THRESHOLD;

  return (
    <View style={styles.frame}>
      <ScrollView
        testID={testID}
        contentContainerStyle={contentContainerStyle}
        onLayout={(event) => setViewHeight(event.nativeEvent.layout.height)}
        onContentSizeChange={(_, height) => setContentHeight(height)}
        onScroll={(event) => setOffset(event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
      >
        {children}
      </ScrollView>
      {moreBelow ? (
        <View pointerEvents="none" testID={`${testID}-fade`} style={styles.fade}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={fadeColor} stopOpacity={0} />
                <Stop offset="1" stopColor={fadeColor} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${gradient})`} />
          </Svg>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    flexShrink: 1,
  },
  fade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: FADE_HEIGHT,
  },
});
