import { createContext, useContext, type ReactNode } from 'react';
import type { BoxShadowValue, ViewStyle } from 'react-native';
import { useTheme, type Theme } from '../themes';

const CardShadowContext = createContext(true);

/**
 * Says whether the cards below it cast their shadow. Cards that lie on one pile, or nearly so, must
 * not all cast one: the soft shadows add up to a dark edge around the pile.
 */
export function CardShadowProvider({
  casts,
  children,
}: {
  readonly casts: boolean;
  readonly children: ReactNode;
}) {
  return <CardShadowContext.Provider value={casts}>{children}</CardShadowContext.Provider>;
}

/** The theme's shadow of a card, or only its glow inside the edge where the card casts none. */
export function useCardShadow(
  role: keyof Pick<Theme['shadows'], 'card' | 'cardBack' | 'categoryCard'>,
): ViewStyle | null {
  const shadow = useTheme().shadows[role];
  if (useContext(CardShadowContext)) {
    return shadow;
  }
  const inner = (shadow.boxShadow as readonly BoxShadowValue[]).filter(({ inset }) => inset);
  return inner.length > 0 ? { boxShadow: inner } : null;
}
