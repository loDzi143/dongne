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

/** User preferences. Persisted locally; no server sync at this stage. */
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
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
      version: 1,
      storage: persistStorage,
      partialize: ({ theme, showGrid }) => ({ theme, showGrid }),
    },
  ),
);
