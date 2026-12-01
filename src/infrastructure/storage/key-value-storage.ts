import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The small slice of AsyncStorage the repositories need.
 *
 * Injecting this interface keeps the repositories testable with an in-memory implementation and
 * leaves the concrete AsyncStorage import in one adapter.
 */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const asyncStorageAdapter: KeyValueStorage = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
};
