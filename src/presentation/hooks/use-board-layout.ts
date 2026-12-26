import { useContext } from 'react';
import { useWindowDimensions } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { calculateBoardLayout, type BoardLayout } from '../layout/board-layout';

/**
 * The sizes of the board in the current window. `reservedHeight` is what the screen shows below
 * the game.
 */
export function useBoardLayout(
  columnCount: number,
  slotCount: number,
  reservedHeight = 0,
): BoardLayout {
  const { width, height } = useWindowDimensions();
  // Not `useSafeAreaInsets()`, because the board can render without a provider.
  const insets = useContext(SafeAreaInsetsContext);
  return calculateBoardLayout({
    windowWidth: width,
    windowHeight: height,
    reservedHeight: reservedHeight + (insets?.top ?? 0) + (insets?.bottom ?? 0),
    columnCount,
    slotCount,
  });
}
