import { act, renderHook } from '@testing-library/react-native';
import { useGenerationRequest } from '@/presentation/hooks/use-generation-request';

type Found = { readonly levelId: string };

/** A search that ends when the test says so, and remembers its signal. */
function heldSearch() {
  let resolve: (found: Found) => void = () => undefined;
  let reject: (cause: Error) => void = () => undefined;
  let signal: AbortSignal | undefined;
  const promise = new Promise<Found>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  const search = jest.fn((given: AbortSignal) => {
    signal = given;
    return promise;
  });

  return { search, resolve, reject, signal: () => signal };
}

const callbacks = () => ({ onFound: jest.fn(), onFailed: jest.fn() });

describe('useGenerationRequest', () => {
  it('does not start a second search while one is running', async () => {
    const { result } = await renderHook(() => useGenerationRequest());
    const first = heldSearch();
    const second = heldSearch();

    await act(async () => {
      result.current.run(first.search, callbacks());
      result.current.run(second.search, callbacks());
    });

    expect(first.search).toHaveBeenCalledTimes(1);
    expect(second.search).not.toHaveBeenCalled();
    expect(result.current.generating).toBe(true);
    expect(result.current.isGenerating()).toBe(true);
  });

  it.each(['resolve', 'reject'] as const)(
    'calls neither callback when a cancelled search still ends by %s',
    async (ending) => {
      const { result } = await renderHook(() => useGenerationRequest());
      const held = heldSearch();
      const done = callbacks();
      await act(async () => {
        result.current.run(held.search, done);
      });

      await act(async () => {
        result.current.cancel();
      });

      expect(held.signal()?.aborted).toBe(true);
      expect(result.current.generating).toBe(false);
      expect(result.current.isGenerating()).toBe(false);

      await act(async () => {
        if (ending === 'resolve') {
          held.resolve({ levelId: 'gen-easy-1' });
        } else {
          held.reject(new Error('too late'));
        }
      });

      expect(done.onFound).not.toHaveBeenCalled();
      expect(done.onFailed).not.toHaveBeenCalled();
    },
  );

  it('keeps a newer search busy when a cancelled one ends late', async () => {
    const { result } = await renderHook(() => useGenerationRequest());
    const first = heldSearch();
    const second = heldSearch();
    await act(async () => {
      result.current.run(first.search, callbacks());
    });
    await act(async () => {
      result.current.cancel();
      result.current.run(second.search, callbacks());
    });

    await act(async () => {
      first.reject(new Error('cancelled'));
    });

    expect(result.current.generating).toBe(true);
    expect(result.current.isGenerating()).toBe(true);
    expect(second.signal()?.aborted).toBe(false);
  });

  it('cancels the search when the screen unmounts', async () => {
    const { result, unmount } = await renderHook(() => useGenerationRequest());
    const held = heldSearch();
    await act(async () => {
      result.current.run(held.search, callbacks());
    });

    await unmount();

    expect(held.signal()?.aborted).toBe(true);
  });
});
