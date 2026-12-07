import { useCallback } from 'react';

import type { Language, Localized } from './language';
import { useLanguageStore } from './language-store';
import { en, type Messages } from './messages/en';
import { ru } from './messages/ru';

export const MESSAGES: Readonly<Record<Language, Messages>> = { ru, en };

/** Interface texts in the current language, and a helper for localized data fields. */
export function useI18n(): {
  language: Language;
  t: Messages;
  localize: (text: Localized) => string;
} {
  const language = useLanguageStore((state) => state.language);
  const localize = useCallback((text: Localized) => text[language], [language]);
  return { language, t: MESSAGES[language], localize };
}
