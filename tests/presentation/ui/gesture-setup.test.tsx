import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { useSharedValue } from 'react-native-reanimated';
import { TestSafeArea } from '@tests/support/ui/test-utils';

function Probe({ onActivate }: { readonly onActivate: () => void }) {
  const offset = useSharedValue(0);
  const pan = usePanGesture({
    testID: 'probe-pan',
    minDistance: 7,
    onActivate: () => {
      offset.value = 1;
      onActivate();
    },
    runOnJS: true,
  });
  return (
    <GestureDetector gesture={pan}>
      <Text>probe</Text>
    </GestureDetector>
  );
}

describe('gesture handler and reanimated test setup', () => {
  it('renders a GestureDetector inside the test root and fires a pan', async () => {
    const onActivate = jest.fn();
    await render(
      <TestSafeArea>
        <Probe onActivate={onActivate} />
      </TestSafeArea>,
    );
    expect(screen.getByText('probe')).toBeTruthy();
    fireGestureHandler(getByGestureTestId('probe-pan'), [
      { oldState: 0, state: 2 },
      { oldState: 2, state: 4 },
      { oldState: 4, state: 5 },
    ]);
    expect(onActivate).toHaveBeenCalledTimes(1);
  });
});
