import { useEffect, type ReactNode } from 'react';

import { useSettingsStore } from '@/features/settings/stores/settings-store';
import { useLanguageStore } from '@/i18n/language-store';

/** Applies the theme preference to <html> so the CSS tokens switch. */
function ThemeSync() {
  const theme = useSettingsStore((state) => state.theme);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;

    const color = getComputedStyle(root).getPropertyValue('--color-app-bg').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  }, [theme]);

  return null;
}

/** Keeps <html lang> on the interface language, for screen readers, hyphenation and fonts. */
function LanguageSync() {
  const language = useLanguageStore((state) => state.language);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <>
      <ThemeSync />
      <LanguageSync />
      {children}
    </>
  );
}
