import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';

jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

// The React Native Jest preset mocks `AppState.addEventListener` without returning a
// subscription. The real API always returns one, and `useGame` removes it on unmount.
// A plain function (not a jest.fn) survives `resetMocks` and `mockRestore` in tests.
const { AppState } = jest.requireActual<typeof import('react-native')>('react-native');
AppState.addEventListener = () => ({ remove: () => undefined });
