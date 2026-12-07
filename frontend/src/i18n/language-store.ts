import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage, storageKey } from '@/lib/storage/safe-storage';

import { DEFAULT_LANGUAGE, type Language } from './language';

interface LanguageState {
  language: Language;
  setLanguage: (language: Language) => void;
}

/** The interface language. Persisted locally; Russian until the player picks another. */
export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: DEFAULT_LANGUAGE,
      setLanguage: (language) => {
        set({ language });
      },
    }),
    {
      name: storageKey('language'),
      version: 1,
      storage: persistStorage,
      partialize: ({ language }) => ({ language }),
    },
  ),
);
