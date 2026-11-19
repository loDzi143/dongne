import { createSafeStorage, storageKey } from './safe-storage';

describe('createSafeStorage', () => {
  it('reads and writes through to the given storage', () => {
    const storage = createSafeStorage(() => window.localStorage);
    storage.setItem('k', 'v');
    expect(storage.getItem('k')).toBe('v');
    void storage.removeItem('k');
    expect(storage.getItem('k')).toBeNull();
  });

  it('swallows errors when storage is unavailable', () => {
    const storage = createSafeStorage(() => {
      throw new Error('SecurityError');
    });
    expect(() => storage.setItem('k', 'v')).not.toThrow();
    expect(storage.getItem('k')).toBeNull();
  });
});

describe('storageKey', () => {
  it('namespaces keys', () => {
    expect(storageKey('settings')).toBe('dongne:settings');
  });
});
