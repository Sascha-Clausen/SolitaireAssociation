import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { placeRadius, useTheme, useThemedStyles, type Theme } from '../themes';

export type EmptyCardPlaceProps = {
  readonly width?: number;
  readonly height?: number;
  /** A mark in the middle, for example a plus. */
  readonly mark?: string;
  readonly markSize?: number;
  readonly markTestID?: string;
  readonly style?: StyleProp<ViewStyle>;
};

/** The dashed outline of a place without a card. Without a size it fills its parent. */
export function EmptyCardPlace({
  width,
  height,
  mark,
  markSize,
  markTestID,
  style,
}: EmptyCardPlaceProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={[
        styles.place,
        width === undefined
          ? styles.fill
          : { width, height, borderRadius: placeRadius(width, theme) },
        style,
      ]}
    >
      {mark === undefined ? null : (
        <Text testID={markTestID} style={[styles.mark, { fontSize: markSize }]}>
          {mark}
        </Text>
      )}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    place: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: theme.colors.emptySlotBorder,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.emptySlotFill,
    },
    fill: {
      flex: 1,
    },
    mark: {
      color: theme.colors.emptySlotMark,
      ...theme.fonts.bold,
    },
  });
