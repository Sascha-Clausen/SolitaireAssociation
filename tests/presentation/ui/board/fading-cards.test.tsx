import { render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import { FadingCards } from '@/presentation/components/fading-cards';
import { TableMotionContext } from '@/presentation/components/table-motion-context';
import type { TablePhase } from '@/presentation/models/table-motion';

const mounted = jest.fn();

function Card() {
  useEffect(() => {
    mounted();
  }, []);
  return <Text>Card</Text>;
}

const table = (phase: TablePhase, fromCentre = false) => (
  <TableMotionContext.Provider value={{ phase, fromCentre }}>
    <FadingCards region="tableau" placeholder={<Text>Outline</Text>}>
      <Card />
    </FadingCards>
    <FadingCards region="other" placeholder={<Text>Outline</Text>}>
      <Text>Pile</Text>
    </FadingCards>
    <FadingCards region="draw" placeholder={<Text>Outline</Text>}>
      <Text>Deck</Text>
    </FadingCards>
  </TableMotionContext.Provider>
);

const opacityOf = (region: string) =>
  StyleSheet.flatten(screen.getByTestId(`fading-cards-${region}`).props.style).opacity;

describe('FadingCards', () => {
  it.each<[TablePhase, boolean, number, number, number]>([
    ['rest', false, 1, 1, 1],
    ['fading', false, 1, 1, 1],
    ['covered', false, 0, 0, 0],
    ['shuffling', false, 0, 0, 0],
    ['dealing', false, 0, 1, 1],
    ['dealing', true, 0, 1, 0],
  ])(
    'in %s (from the centre: %s) shows tableau %d, other %d, draw pile %d',
    async (phase, fromCentre, tableau, other, draw) => {
      await render(table(phase, fromCentre));

      expect(opacityOf('tableau')).toBe(tableau);
      expect(opacityOf('other')).toBe(other);
      expect(opacityOf('draw')).toBe(draw);
      expect(screen.queryAllByText('Outline')).toHaveLength(phase === 'rest' ? 0 : 3);
    },
  );

  it('never remounts a card when the phase changes', async () => {
    mounted.mockClear();
    const view = await render(table('rest'));

    for (const phase of ['fading', 'covered', 'shuffling', 'dealing', 'rest'] as const) {
      await view.rerender(table(phase));
    }

    expect(mounted).toHaveBeenCalledTimes(1);
  });
});
