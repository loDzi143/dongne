import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { ThemePreference } from '@/features/settings/types/settings-types';
import { persistStorage, storageKey } from '@/lib/storage/safe-storage';

interface SettingsState {
  theme: ThemePreference;
  showGrid: boolean;
  setTheme: (theme: ThemePreference) => void;
  setShowGrid: (showGrid: boolean) => void;
}

interface PersistedSettings {
  theme: ThemePreference;
  showGrid: boolean;
}

/** Older saves used `'system'`. Anything that is not an explicit dark choice becomes light. */
function migrateSettings(persisted: unknown): PersistedSettings {
  const state = (persisted ?? {}) as { theme?: string; showGrid?: boolean };
  return {
    theme: state.theme === 'dark' ? 'dark' : 'light',
    showGrid: typeof state.showGrid === 'boolean' ? state.showGrid : true,
  };
}

/** User preferences. Persisted locally; no server sync at this stage. */
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'light',
      showGrid: true,
      setTheme: (theme) => {
        set({ theme });
      },
      setShowGrid: (showGrid) => {
        set({ showGrid });
      },
    }),
    {
      name: storageKey('settings'),
      version: 2,
      storage: persistStorage,
      partialize: ({ theme, showGrid }) => ({ theme, showGrid }),
      migrate: (persisted) => migrateSettings(persisted),
    },
  ),
);
