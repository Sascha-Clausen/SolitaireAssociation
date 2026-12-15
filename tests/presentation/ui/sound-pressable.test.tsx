import { render, screen, userEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SoundPressable } from '@/presentation/components/sound-pressable';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn() },
  configureAudio: jest.fn(),
}));

const play = soundPlayer.play as jest.Mock;

beforeEach(() => {
  play.mockClear();
});

function tapCalls() {
  return play.mock.calls.filter(([cue]) => cue === 'tap');
}

describe('SoundPressable', () => {
  it('plays tap once, then calls onPress', async () => {
    const services = makeServices([]);
    const Wrapper = makeWrapper(services);
    const user = userEvent.setup();
    const order: string[] = [];
    play.mockImplementation((cue: string) => order.push(`play:${cue}`));
    const onPress = jest.fn(() => order.push('onPress'));
    await render(
      <Wrapper>
        <SoundPressable testID="sound-button" accessibilityRole="button" onPress={onPress}>
          <Text>Go</Text>
        </SoundPressable>
      </Wrapper>,
    );

    await user.press(screen.getByTestId('sound-button'));

    expect(tapCalls()).toHaveLength(1);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['play:tap', 'onPress']);
  });

  it('plays nothing and does not call onPress when disabled', async () => {
    const services = makeServices([]);
    const Wrapper = makeWrapper(services);
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(
      <Wrapper>
        <SoundPressable testID="sound-button" accessibilityRole="button" disabled onPress={onPress}>
          <Text>Go</Text>
        </SoundPressable>
      </Wrapper>,
    );

    await user.press(screen.getByTestId('sound-button'));

    expect(play).not.toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();
  });

  it('calls onPress but plays nothing while Sound is off', async () => {
    const services = makeServices([]);
    await services.playerSettings.set({
      soundEnabled: false,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      themeId: null,
    });
    const Wrapper = makeWrapper(services);
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(
      <Wrapper>
        <SoundPressable testID="sound-button" accessibilityRole="button" onPress={onPress}>
          <Text>Go</Text>
        </SoundPressable>
      </Wrapper>,
    );

    await user.press(screen.getByTestId('sound-button'));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(play).not.toHaveBeenCalled();
  });

  it('accepts the usual Pressable props, including a style function and accessibility labels', async () => {
    const services = makeServices([]);
    const Wrapper = makeWrapper(services);
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(
      <Wrapper>
        <SoundPressable
          testID="sound-button"
          accessibilityRole="button"
          accessibilityLabel="Restart level"
          style={({ pressed }) => [{ opacity: pressed ? 0.5 : 1 }]}
          onPress={onPress}
        >
          <Text>Restart</Text>
        </SoundPressable>
      </Wrapper>,
    );

    const button = screen.getByRole('button', { name: 'Restart level' });
    expect(button).toBeTruthy();

    await user.press(button);

    expect(tapCalls()).toHaveLength(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
