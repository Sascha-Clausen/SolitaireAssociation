import { fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import OptionsRoute from '@/app/options';
import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import type { AppServices } from '@/application/app-services';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);
const mockRedirect = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    replace: (href: unknown) => mockReplace(href),
    back: () => mockBack(),
    canGoBack: () => mockCanGoBack(),
  },
  Redirect: ({ href }: { href: string }) => {
    mockRedirect(href);
    return null;
  },
}));

beforeEach(() => {
  mockReplace.mockClear();
  mockBack.mockClear();
  mockRedirect.mockClear();
});

async function renderOptions(services: AppServices = makeServices([])) {
  const user = userEvent.setup();
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <OptionsRoute />
      </Wrapper>
    </TestSafeArea>,
  );
  return { user, services };
}

describe('Options screen', () => {
  it('shows the sections and every current value', async () => {
    const services = makeServices([]);
    await services.options.set({ ...DEFAULT_APP_OPTIONS, branchLimit: 4 });
    await renderOptions(services);

    expect(screen.getByText('Options')).toBeVisible();
    expect(screen.getByText('Generation')).toBeVisible();
    expect(screen.getByText('Gameplay')).toBeVisible();
    expect(screen.getByText('Drag')).toBeVisible();
    expect(screen.getByText('Motion')).toBeVisible();
    expect(screen.getByTestId('option-joinAnimation-value')).toHaveTextContent('Dip and pop');
    expect(screen.getByTestId('option-quickPlayTimeLimitMs-value')).toHaveTextContent('3.0 s');
    expect(screen.getByTestId('option-branchLimit-value')).toHaveTextContent('4 branches');
    expect(screen.getByTestId('option-undoMode-value')).toHaveTextContent(
      'Charge (move stays spent)',
    );
    expect(screen.getByTestId('option-dragGhostScale-value')).toHaveTextContent('105%');
  });

  it('applies a step at once to the running options', async () => {
    const { user, services } = await renderOptions();

    await user.press(screen.getByTestId('option-candidateLimit-increment'));
    await user.press(screen.getByTestId('option-customTimeLimitMs-decrement'));

    expect(screen.getByTestId('option-candidateLimit-value')).toHaveTextContent('11 levels');
    expect(screen.getByTestId('option-customTimeLimitMs-value')).toHaveTextContent('4 s');
    expect(services.options.get()).toMatchObject({ candidateLimit: 11, customTimeLimitMs: 4000 });
  });

  it('steps a choice through its list and disables the stepper at its end', async () => {
    const { user, services } = await renderOptions();
    expect(screen.getByTestId('option-undoMode-decrement')).toBeDisabled();

    await user.press(screen.getByTestId('option-undoMode-increment'));

    expect(screen.getByTestId('option-undoMode-value')).toHaveTextContent(
      'Refund (move comes back)',
    );
    expect(screen.getByTestId('option-undoMode-increment')).toBeDisabled();
    expect(services.options.get().undoMode).toBe('refund');
  });

  it('makes a wrong association free from the Gameplay section', async () => {
    const { user, services } = await renderOptions();
    expect(screen.getByTestId('option-associationCost-value')).toHaveTextContent('Costs 1 move');

    await user.press(screen.getByTestId('option-associationCost-increment'));

    expect(screen.getByTestId('option-associationCost-value')).toHaveTextContent('Free');
    expect(services.options.get().associationCost).toBe('free');
  });

  it('lets a screen reader adjust a row', async () => {
    const { services } = await renderOptions();

    await fireEvent(screen.getByTestId('option-dragSnapBackMs'), 'accessibilityAction', {
      nativeEvent: { actionName: 'decrement' },
    });

    expect(screen.getByTestId('option-dragSnapBackMs')).toHaveProp(
      'accessibilityRole',
      'adjustable',
    );
    expect(services.options.get().dragSnapBackMs).toBe(160);
  });

  it('resets every option to its default after confirming', async () => {
    const services = makeServices([]);
    await services.options.set({ ...DEFAULT_APP_OPTIONS, undoDepth: 9, dragMinDistance: 20 });
    const { user } = await renderOptions(services);

    await user.press(screen.getByTestId('options-reset'));
    const dialog = await screen.findByTestId('reset-options-modal');
    expect(within(dialog).getByText('Reset all options?')).toBeVisible();
    await user.press(screen.getByTestId('confirm-modal-cancel'));
    expect(services.options.get().undoDepth).toBe(9);

    await user.press(screen.getByTestId('options-reset'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(services.options.get()).toEqual(DEFAULT_APP_OPTIONS);
    expect(screen.getByTestId('option-undoDepth-value')).toHaveTextContent('50 moves');
  });

  it('goes back, or to the start screen without history', async () => {
    const { user } = await renderOptions();

    await user.press(screen.getByTestId('options-back'));
    expect(mockBack).toHaveBeenCalledTimes(1);

    mockCanGoBack.mockReturnValueOnce(false);
    await user.press(screen.getByTestId('options-back'));
    expect(mockReplace).toHaveBeenCalledWith('/');
  });
});

describe('Options route in a release build', () => {
  const globals = globalThis as unknown as { __DEV__: boolean };

  afterEach(() => {
    globals.__DEV__ = true;
  });

  it('redirects to the start screen and shows no options', async () => {
    globals.__DEV__ = false;

    await renderOptions();

    expect(mockRedirect).toHaveBeenCalledWith('/');
    expect(screen.queryByTestId('options-reset')).toBeNull();
  });
});

describe('Options screen: Word bank row', () => {
  it('shows English first and cancels the game in progress when the bank changes', async () => {
    const services = makeServices([]);
    const cancelGame = jest.spyOn(services, 'cancelGame');
    const { user } = await renderOptions(services);
    expect(screen.getByTestId('option-wordBank-value')).toHaveTextContent('English');

    await user.press(screen.getByTestId('option-candidateLimit-increment'));
    expect(cancelGame).not.toHaveBeenCalled();

    await user.press(screen.getByTestId('option-wordBank-increment'));

    expect(screen.getByTestId('option-wordBank-value')).toHaveTextContent('German');
    expect(services.options.get().wordBank).toBe('german');
    expect(cancelGame).toHaveBeenCalledTimes(1);
  });

  it('keeps the game when a reset leaves the bank on English', async () => {
    const services = makeServices([]);
    const cancelGame = jest.spyOn(services, 'cancelGame');
    const { user } = await renderOptions(services);

    await user.press(screen.getByTestId('options-reset'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(cancelGame).not.toHaveBeenCalled();
  });

  it('cancels the game when a reset brings the bank back to English', async () => {
    const services = makeServices([]);
    await services.options.set({ ...DEFAULT_APP_OPTIONS, wordBank: 'german' });
    const cancelGame = jest.spyOn(services, 'cancelGame');
    const { user } = await renderOptions(services);

    await user.press(screen.getByTestId('options-reset'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(services.options.get().wordBank).toBe('english');
    expect(cancelGame).toHaveBeenCalledTimes(1);
  });
});

describe('Options route with the preview switch on', () => {
  const globals = globalThis as unknown as { __DEV__: boolean };

  afterEach(() => {
    globals.__DEV__ = true;
    delete process.env.EXPO_PUBLIC_DEV_TOOLS;
  });

  it('shows the options in a release build when the preview switch is 1', async () => {
    globals.__DEV__ = false;
    process.env.EXPO_PUBLIC_DEV_TOOLS = '1';

    await renderOptions();

    expect(mockRedirect).not.toHaveBeenCalled();
    expect(screen.getByTestId('options-reset')).toBeVisible();
  });
});
