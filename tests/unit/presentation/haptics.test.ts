import * as Haptics from 'expo-haptics';
import { haptics } from '@/presentation/haptics';

beforeEach(() => {
  jest.clearAllMocks();
});

describe('haptics', () => {
  it('fires the selection haptic', () => {
    haptics.select();

    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  it('fires the success haptic', () => {
    haptics.success();

    expect(Haptics.notificationAsync).toHaveBeenCalledWith(
      Haptics.NotificationFeedbackType.Success,
    );
  });

  it('fires the warning haptic', () => {
    haptics.warning();

    expect(Haptics.notificationAsync).toHaveBeenCalledWith(
      Haptics.NotificationFeedbackType.Warning,
    );
  });

  it('ignores a haptics failure', async () => {
    (Haptics.selectionAsync as jest.Mock).mockRejectedValueOnce(new Error('no engine'));

    expect(() => haptics.select()).not.toThrow();
    await Promise.resolve();
  });
});
