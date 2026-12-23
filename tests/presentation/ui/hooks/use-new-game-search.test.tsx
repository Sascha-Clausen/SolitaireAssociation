import { act, renderHook } from '@testing-library/react-native';
import type { CreateGeneratedGameResult } from '@/application/use-cases/create-generated-game';
import { DEFAULT_CUSTOM_SETTINGS } from '@/domain/generation/custom-settings';
import { SEARCH_DELAY_MS, useNewGameSearch } from '@/presentation/hooks/use-new-game-search';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

type Search = {
  readonly signal: AbortSignal;
  readonly resolve: (levelId: string) => void;
  readonly reject: (cause: Error) => void;
};

async function setup() {
  const services = makeServices([]);
  const searches: Search[] = [];
  const search = (signal: AbortSignal) =>
    new Promise<CreateGeneratedGameResult>((resolve, reject) => {
      searches.push({ signal, resolve: (levelId) => resolve({ levelId }), reject });
    });
  const generate = jest
    .spyOn(services, 'createGeneratedGame')
    .mockImplementation((_mode, signal) => search(signal!));
  const custom = jest
    .spyOn(services, 'createCustomGame')
    .mockImplementation((_settings, signal) => search(signal!));
  const hook = await renderHook(() => useNewGameSearch(), { wrapper: makeWrapper(services) });
  const handlers = { onFound: jest.fn(), onFailed: jest.fn() };
  const start = () => act(async () => hook.result.current.start({ mode: 'easy' }, handlers));
  return { hook, searches, generate, custom, handlers, start };
}

const pass = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('useNewGameSearch', () => {
  it('starts only after the delay', async () => {
    const { generate, start } = await setup();
    await start();

    await pass(SEARCH_DELAY_MS - 1);
    expect(generate).not.toHaveBeenCalled();
    await pass(1);

    expect(generate).toHaveBeenCalledWith('easy', expect.anything());
  });

  it('reports a level or a failure', async () => {
    const { searches, handlers, start } = await setup();
    await start();
    await pass(SEARCH_DELAY_MS);
    await act(async () => searches[0].resolve('gen-easy-1'));
    expect(handlers.onFound).toHaveBeenCalledWith('gen-easy-1');

    await start();
    await pass(SEARCH_DELAY_MS);
    const cause = new Error('none');
    await act(async () => searches[1].reject(cause));
    expect(handlers.onFailed).toHaveBeenCalledWith(cause);
  });

  it('searches for a Custom level from its values', async () => {
    const { custom, hook, handlers } = await setup();

    await act(async () =>
      hook.result.current.start({ mode: 'custom', settings: DEFAULT_CUSTOM_SETTINGS }, handlers),
    );
    await pass(SEARCH_DELAY_MS);

    expect(custom).toHaveBeenCalledWith(DEFAULT_CUSTOM_SETTINGS, expect.anything());
  });

  it('never calls the service when cancelled before the start', async () => {
    const { hook, generate, start } = await setup();
    await start();

    hook.result.current.cancel();
    await pass(SEARCH_DELAY_MS);

    expect(generate).not.toHaveBeenCalled();
  });

  it('cancels a running search, which then answers nobody', async () => {
    const { hook, searches, handlers, start } = await setup();
    await start();
    await pass(SEARCH_DELAY_MS);

    hook.result.current.cancel();
    expect(searches[0].signal.aborted).toBe(true);
    await act(async () => searches[0].reject(new Error('cancelled')));

    expect(handlers.onFailed).not.toHaveBeenCalled();
    expect(handlers.onFound).not.toHaveBeenCalled();
  });

  it('cancels on unmount', async () => {
    const { hook, searches, handlers, start } = await setup();
    await start();
    await pass(SEARCH_DELAY_MS);

    await hook.unmount();
    await act(async () => searches[0].resolve('gen-easy-1'));

    expect(searches[0].signal.aborted).toBe(true);
    expect(handlers.onFound).not.toHaveBeenCalled();
  });

  it('keeps a cancelled run from answering for a new one', async () => {
    const { searches, handlers, start } = await setup();
    await start();
    await pass(SEARCH_DELAY_MS);
    await start();
    await pass(SEARCH_DELAY_MS);

    await act(async () => searches[0].resolve('gen-easy-1'));
    await act(async () => searches[1].resolve('gen-easy-2'));

    expect(handlers.onFound.mock.calls).toEqual([['gen-easy-2']]);
  });
});
