import { act, renderHook } from '@testing-library/react-native';
import { DEFAULT_APP_OPTIONS } from '@/presentation/options/app-options';
import { useAppOptions } from '@/presentation/hooks/use-app-options';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

describe('useAppOptions', () => {
  it('returns the current options and re-renders when they change', async () => {
    const services = makeServices([]);
    const { result } = await renderHook(() => useAppOptions(), {
      wrapper: makeWrapper(services),
    });

    expect(result.current).toEqual(DEFAULT_APP_OPTIONS);

    await act(async () => {
      await services.options.set({ ...DEFAULT_APP_OPTIONS, dragGhostScale: 1.2 });
    });

    expect(result.current.dragGhostScale).toBe(1.2);
  });

  it('returns the same object until an option changes, so effects on it do not run again', async () => {
    const services = makeServices([]);
    const { result, rerender } = await renderHook(() => useAppOptions(), {
      wrapper: makeWrapper(services),
    });
    const before = result.current;

    await rerender(undefined);

    expect(result.current).toBe(before);
  });
});
