import AsyncStorage from '@react-native-async-storage/async-storage';
import { createEnvelopeRepository } from '@/infrastructure/repositories/envelope-repository';

const KEY = '@test/entry';
const repository = createEnvelopeRepository<number>({
  key: KEY,
  version: 3,
  decode: (data) => (typeof data === 'number' ? data : null),
});

describe('createEnvelopeRepository', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('round-trips a value in a versioned envelope', async () => {
    await repository.save(5);

    expect(JSON.parse((await AsyncStorage.getItem(KEY)) as string)).toEqual({
      version: 3,
      data: 5,
    });
    await expect(repository.load()).resolves.toBe(5);
  });

  it('reads missing, corrupt, other-version and rejected data as null', async () => {
    await expect(repository.load()).resolves.toBeNull();
    await AsyncStorage.setItem(KEY, '{nope');
    await expect(repository.load()).resolves.toBeNull();
    await AsyncStorage.setItem(KEY, JSON.stringify({ version: 2, data: 5 }));
    await expect(repository.load()).resolves.toBeNull();
    await AsyncStorage.setItem(KEY, JSON.stringify({ version: 3, data: 'x' }));
    await expect(repository.load()).resolves.toBeNull();
  });

  it('clears the entry', async () => {
    await repository.save(5);
    await repository.clear();

    await expect(repository.load()).resolves.toBeNull();
  });
});
