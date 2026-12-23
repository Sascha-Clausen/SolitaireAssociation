import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { RulesModal } from '@/presentation/components/rules-modal';

const scrollView = () => screen.getByTestId('rules-scroll');
const fade = () => screen.queryByTestId('rules-scroll-fade');

async function layOut(viewHeight: number, contentHeight: number) {
  await fireEvent(scrollView(), 'layout', { nativeEvent: { layout: { height: viewHeight } } });
  await fireEvent(scrollView(), 'contentSizeChange', 320, contentHeight);
}

const scrollTo = (offset: number) =>
  fireEvent.scroll(scrollView(), { nativeEvent: { contentOffset: { x: 0, y: offset } } });

describe('RulesModal', () => {
  it('fades the bottom edge only while more text waits below', async () => {
    await render(<RulesModal visible onClose={() => {}} />);

    await layOut(600, 1500);
    expect(fade()).not.toBeNull();

    await scrollTo(900);
    expect(fade()).toBeNull();

    await scrollTo(0);
    expect(fade()).not.toBeNull();
  });

  it('shows no fade when the text fits', async () => {
    await render(<RulesModal visible onClose={() => {}} />);

    await layOut(600, 600);

    expect(fade()).toBeNull();
  });

  it('keeps the dialog clear of the system bars', async () => {
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 47, bottom: 48, left: 0, right: 0 }}>
        <RulesModal visible onClose={() => {}} />
      </SafeAreaInsetsContext.Provider>,
    );

    expect(screen.getByTestId('rules-modal-backdrop')).toHaveStyle({
      paddingTop: 55,
      paddingBottom: 56,
    });
  });
});
