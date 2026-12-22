import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { CardBack } from '@/presentation/components/card-back';
import { GameHeader } from '@/presentation/components/game-header';
import { ThemeProvider, type Theme } from '@/presentation/themes';
import { neonHorizonTheme } from '@/presentation/themes/neon-horizon';
import { sunnyMeadowTheme } from '@/presentation/themes/sunny-meadow';

async function renderWith(theme: Theme) {
  await render(
    <ThemeProvider theme={theme}>
      <CardBack width={60} height={90} testID="back" />
      <GameHeader
        levelName="Easy"
        movesRemaining={72}
        completedCategories={0}
        totalCategories={3}
      />
    </ThemeProvider>,
  );
}

const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style);

describe('theme shadows', () => {
  it('glows the card back and the header pills in Neon Horizon', async () => {
    await renderWith(neonHorizonTheme);

    const { cardBack, headerPill, movesBadge } = neonHorizonTheme.shadows;
    expect(styleOf('back').boxShadow).toEqual(cardBack.boxShadow);
    expect(styleOf('game-status-pill').boxShadow).toEqual(headerPill.boxShadow);
    expect(styleOf('moves-pill').boxShadow).toEqual(movesBadge.boxShadow);
  });

  it('keeps the card shadow and unshadowed pills in Sunny Meadow', async () => {
    await renderWith(sunnyMeadowTheme);

    expect(styleOf('back')).toMatchObject(sunnyMeadowTheme.shadows.card);
    expect(styleOf('game-status-pill').boxShadow).toBeUndefined();
    expect(styleOf('moves-pill').boxShadow).toBeUndefined();
  });
});
