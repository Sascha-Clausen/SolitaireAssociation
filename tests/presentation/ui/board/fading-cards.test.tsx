import { render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import { FadingCards } from '@/presentation/components/fading-cards';
import { TablePhaseContext } from '@/presentation/components/table-motion-context';
import type { TablePhase } from '@/presentation/models/table-motion';

const mounted = jest.fn();

function Card() {
  useEffect(() => {
    mounted();
  }, []);
  return <Text>Card</Text>;
}

const table = (phase: TablePhase) => (
  <TablePhaseContext.Provider value={phase}>
    <FadingCards region="tableau" placeholder={<Text>Outline</Text>}>
      <Card />
    </FadingCards>
    <FadingCards region="other" placeholder={<Text>Outline</Text>}>
      <Text>Pile</Text>
    </FadingCards>
  </TablePhaseContext.Provider>
);

const opacityOf = (region: string) =>
  StyleSheet.flatten(screen.getByTestId(`fading-cards-${region}`).props.style).opacity;

describe('FadingCards', () => {
  it.each<[TablePhase, number, number]>([
    ['rest', 1, 1],
    ['fading', 1, 1],
    ['covered', 0, 0],
    ['dealing', 0, 1],
  ])('in %s shows the tableau at %d and the other piles at %d', async (phase, tableau, other) => {
    await render(table(phase));

    expect(opacityOf('tableau')).toBe(tableau);
    expect(opacityOf('other')).toBe(other);
    expect(screen.queryAllByText('Outline')).toHaveLength(phase === 'rest' ? 0 : 2);
  });

  it('never remounts a card when the phase changes', async () => {
    mounted.mockClear();
    const view = await render(table('rest'));

    for (const phase of ['fading', 'covered', 'dealing', 'rest'] as const) {
      await view.rerender(table(phase));
    }

    expect(mounted).toHaveBeenCalledTimes(1);
  });
});
