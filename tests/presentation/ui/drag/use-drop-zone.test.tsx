import { renderHook } from '@testing-library/react-native';
import { useDropZone } from '@/presentation/drag/use-drop-zone';
import type { Destination } from '@/presentation/models/destination';

jest.mock('@/presentation/drag/drag-context', () => {
  const registerZone = jest.fn(() => () => {});
  return {
    ...jest.requireActual('@/presentation/drag/drag-context'),
    useDrag: () => ({ registerZone }),
    __registerZone: registerZone,
  };
});

const registerZone = (
  jest.requireMock('@/presentation/drag/drag-context') as {
    __registerZone: jest.Mock;
  }
).__registerZone;

describe('useDropZone', () => {
  beforeEach(() => registerZone.mockClear());

  it('does not re-register when a new but equal destination object is passed', async () => {
    const { rerender } = await renderHook(
      ({ destination }: { destination: Destination }) => useDropZone(destination),
      { initialProps: { destination: { kind: 'tableau', columnIndex: 0 } as Destination } },
    );
    await rerender({ destination: { kind: 'tableau', columnIndex: 0 } });

    expect(registerZone).toHaveBeenCalledTimes(1);
  });

  it('re-registers when the destination changes', async () => {
    const { rerender } = await renderHook(
      ({ destination }: { destination: Destination }) => useDropZone(destination),
      { initialProps: { destination: { kind: 'tableau', columnIndex: 0 } as Destination } },
    );
    await rerender({ destination: { kind: 'foundation', slotIndex: 0 } });

    expect(registerZone).toHaveBeenCalledTimes(2);
  });
});
