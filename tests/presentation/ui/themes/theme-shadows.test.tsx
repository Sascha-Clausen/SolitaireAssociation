import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { CardBack } from '@/presentation/components/card-back';
import { CategoryCardView } from '@/presentation/components/category-card-view';
import { GameHeader } from '@/presentation/components/game-header';
import { ThemeProvider, type Theme } from '@/presentation/themes';
import { neonHorizonTheme } from '@/presentation/themes/neon-horizon';
import { sunnyMeadowTheme } from '@/presentation/themes/sunny-meadow';

async function renderWith(theme: Theme, movesRemaining = 72) {
  await render(
    <ThemeProvider theme={theme}>
      <CardBack width={60} height={90} testID="back" />
      <CategoryCardView label="Fruit" width={60} height={90} testID="category" />
      <GameHeader
        levelName="Easy"
        movesRemaining={movesRemaining}
        completedCategories={0}
        totalCategories={3}
      />
    </ThemeProvider>,
  );
}

const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style);

describe('theme shadows', () => {
  it('glows the card back, the category card and the header pills in Neon Horizon', async () => {
    await renderWith(neonHorizonTheme);

    const { cardBack, headerPill, movesBadge } = neonHorizonTheme.shadows;
    expect(styleOf('back').boxShadow).toEqual(cardBack.boxShadow);
    expect(styleOf('category')).toMatchObject(neonHorizonTheme.shadows.categoryCard);
    expect(styleOf('game-status-pill').boxShadow).toEqual(headerPill.boxShadow);
    expect(styleOf('moves-pill').boxShadow).toEqual(movesBadge.boxShadow);
  });

  it('rings a selected category card in its own color in Neon Horizon', async () => {
    await render(
      <ThemeProvider theme={neonHorizonTheme}>
        <CategoryCardView label="Fruit" width={60} height={90} testID="category" selected />
      </ThemeProvider>,
    );

    expect(styleOf('category').borderColor).toBe(neonHorizonTheme.colors.categorySelection);
  });

  it('gives the moves badge its low edge and glow at 5 moves in Neon Horizon', async () => {
    await renderWith(neonHorizonTheme, 5);

    const { colors, shadows } = neonHorizonTheme;
    expect(styleOf('moves-pill')).toMatchObject({
      backgroundColor: colors.movesBadgeLow,
      borderColor: colors.movesBadgeLowBorder,
      boxShadow: shadows.movesBadgeLow.boxShadow,
    });
  });

  it('keeps the card shadow and unshadowed pills in Sunny Meadow', async () => {
    await renderWith(sunnyMeadowTheme);

    expect(styleOf('back')).toMatchObject(sunnyMeadowTheme.shadows.card);
    expect(styleOf('category')).toMatchObject(sunnyMeadowTheme.shadows.card);
    expect(styleOf('game-status-pill').boxShadow).toBeUndefined();
    expect(styleOf('moves-pill').boxShadow).toBeUndefined();
  });
});
