import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ConfirmModal } from '@/presentation/components/confirm-modal';
import { RulesModal } from '@/presentation/components/rules-modal';
import { GameScreen } from '@/presentation/screens/game-screen';
import { ServicesProvider } from '@/presentation/services-context';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { seedBloomGame } from '@tests/support/fixtures/seed-game';
import { withTestPlayerSettings } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.setTimeout(20000);

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn() },
  configureAudio: jest.fn(),
}));

const play = soundPlayer.play as jest.Mock;

async function openMenu() {
  const storage = new MemoryStorage();
  const { id } = await seedBloomGame(storage);
  const services = withTestPlayerSettings(createAppServices({ storage }));
  const user = userEvent.setup();
  await render(
    <TestSafeArea>
      <ServicesProvider services={services}>
        <GameScreen levelId={id} />
      </ServicesProvider>
    </TestSafeArea>,
  );
  await user.press(await screen.findByTestId('game-menu-button'));
  play.mockClear();
  return { user, storage };
}

describe('Closing the game menu with the hardware back button', () => {
  it('closes the menu with the Tap sound of Resume', async () => {
    await openMenu();

    // The backdrop's parent is the Modal itself.
    await fireEvent(screen.getByTestId('menu-modal-backdrop').parent!, 'requestClose');

    expect(screen.queryByTestId('menu-modal')).toBeNull();
    expect(play.mock.calls).toEqual([['tap']]);
  });
});

describe('Closing the game menu with a background tap', () => {
  it('closes the menu silently and leaves the game unchanged', async () => {
    const { user, storage } = await openMenu();
    const setItem = jest.spyOn(storage, 'setItem');

    await user.press(screen.getByTestId('menu-modal-dismiss'));

    expect(screen.queryByTestId('menu-modal')).toBeNull();
    expect(play).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  });

  it('keeps the menu open on a tap on the menu card', async () => {
    const { user } = await openMenu();

    await user.press(screen.getByText('Menu'));

    expect(screen.getByTestId('menu-modal')).toBeTruthy();
  });

  it('gives How to play no tappable background', async () => {
    await render(<RulesModal visible onClose={jest.fn()} />);

    expect(screen.queryByTestId('rules-modal-dismiss')).toBeNull();
  });

  it('gives a confirm dialog no tappable background', async () => {
    await render(
      <ConfirmModal
        visible
        title="Restart?"
        body="Progress is lost."
        confirmLabel="Restart"
        cancelLabel="Cancel"
      />,
    );

    expect(screen.queryByTestId('confirm-modal-dismiss')).toBeNull();
  });
});
