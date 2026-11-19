import { useEffect, type ReactNode } from 'react';

import { useResolvedTheme } from '@/features/settings/hooks/use-resolved-theme';
import { useSettingsStore } from '@/features/settings/stores/settings-store';

/** Applies the theme preference to <html> so the CSS tokens switch. */
function ThemeSync() {
  const preference = useSettingsStore((state) => state.theme);
  const resolved = useResolvedTheme();

  useEffect(() => {
    const root = document.documentElement;
    if (preference === 'system') delete root.dataset.theme;
    else root.dataset.theme = preference;

    const color = getComputedStyle(root).getPropertyValue('--color-app-bg').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  }, [preference, resolved]);

  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <>
      <ThemeSync />
      {children}
    </>
  );
}
