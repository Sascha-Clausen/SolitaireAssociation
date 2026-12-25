import { StyleSheet, Text, View } from 'react-native';
import { lockMarkIconSize, LOCK_SHAPES } from '../layout/lock-mark';
import type { LockMark } from '../selectors/game-view-model';
import { SymbolIcon } from '../icons/symbol-icon';
import { useTableauStrip } from './tableau-strip-context';
import { useTheme, useThemedStyles, type Theme } from '../themes';

export type LockMarkViewProps = {
  readonly mark: LockMark;
  readonly cardWidth: number;
  readonly testID?: string;
};

/**
 * The lock or key icon on the strip of a face-down card, in its color with its shape beside it.
 * The strip is the only part of a buried card that shows, so the mark sits along the top.
 */
export function LockMarkView({ mark, cardWidth, testID }: LockMarkViewProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const size = lockMarkIconSize(cardWidth);
  const top = Math.round((useTableauStrip(cardWidth) - size) / 2);
  const color = theme.locks[mark.color];

  return (
    <View testID={testID} pointerEvents="none" style={[styles.mark, { top }]}>
      <SymbolIcon
        android={mark.role}
        ios={mark.role === 'lock' ? 'lock.fill' : 'key.fill'}
        size={size}
        color={color}
        fallback={
          <Text style={{ color, fontSize: size * 0.8 }}>{mark.role === 'lock' ? '🔒' : '🔑'}</Text>
        }
      />
      <Text style={[styles.shape, { color, fontSize: Math.round(size * 0.7) }]}>
        {LOCK_SHAPES[mark.color]}
      </Text>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    mark: {
      position: 'absolute',
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 5,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.lockMarkBackdrop,
    },
    shape: {
      ...theme.fonts.bold,
    },
  });
