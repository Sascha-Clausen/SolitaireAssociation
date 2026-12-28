import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';

jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
}));

// expo-audio has no native module under Jest. Each player records its calls; tests that check
// cues mock `src/presentation/sound/sound-player` instead.
jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  createAudioPlayer: jest.fn(() => ({
    currentTime: 0,
    playing: false,
    play: jest.fn(),
    pause: jest.fn(),
    seekTo: jest.fn(async () => undefined),
    replace: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    remove: jest.fn(),
    release: jest.fn(),
  })),
}));

// The React Native Jest preset mocks `AppState.addEventListener` without returning a
// subscription. The real API always returns one, and `useGame` removes it on unmount.
// A plain function (not a jest.fn) survives `resetMocks` and `mockRestore` in tests.
const { AppState } = jest.requireActual<typeof import('react-native')>('react-native');
AppState.addEventListener = () => ({ remove: () => undefined });

// Worklets has no native runtime under Jest; Gesture Handler 3 touches it on import.
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));

// The clipboard has no native module under Jest; tests read the calls.
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
