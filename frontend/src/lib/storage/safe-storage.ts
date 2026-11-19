import { createJSONStorage, type StateStorage } from 'zustand/middleware';

/**
 * localStorage wrapper that never throws. Storage can be unavailable (private mode,
 * blocked site data, quota exceeded); in that case the app keeps working with in-memory state.
 */
export function createSafeStorage(
  getStorage: () => Storage = () => window.localStorage,
): StateStorage {
  const resolve = (): Storage | null => {
    try {
      return getStorage();
    } catch {
      return null;
    }
  };

  return {
    getItem(name) {
      try {
        return resolve()?.getItem(name) ?? null;
      } catch {
        return null;
      }
    },
    setItem(name, value) {
      try {
        resolve()?.setItem(name, value);
      } catch {
        // Ignore quota / access errors: persistence is a convenience, not a requirement.
      }
    },
    removeItem(name) {
      try {
        resolve()?.removeItem(name);
      } catch {
        // See setItem.
      }
    },
  };
}

/** JSON storage for zustand's `persist` middleware. */
export const persistStorage = createJSONStorage(() => createSafeStorage());

/** Namespaced key so Dongne never collides with other apps on the same origin. */
export function storageKey(name: string): string {
  return `dongne:${name}`;
}
