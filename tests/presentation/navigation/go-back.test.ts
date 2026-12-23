import { goBack } from '@/presentation/navigation/go-back';

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);

jest.mock('expo-router', () => ({
  router: {
    replace: (href: unknown) => mockReplace(href),
    back: () => mockBack(),
    canGoBack: () => mockCanGoBack(),
  },
}));

beforeEach(() => {
  mockReplace.mockClear();
  mockBack.mockClear();
});

describe('goBack', () => {
  it('goes to the previous screen', () => {
    mockCanGoBack.mockReturnValue(true);

    goBack();

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('goes to the start screen when this one was opened directly', () => {
    mockCanGoBack.mockReturnValue(false);

    goBack();

    expect(mockReplace).toHaveBeenCalledWith('/');
    expect(mockBack).not.toHaveBeenCalled();
  });
});
