import { useSettingsStore } from '@/features/settings/stores/settings-store';
import type { ResolvedTheme } from '@/features/settings/types/settings-types';
import { useMediaQuery } from '@/hooks/use-media-query';

/** The theme actually in effect: the user's choice, or the OS preference for 'system'. */
export function useResolvedTheme(): ResolvedTheme {
  const preference = useSettingsStore((state) => state.theme);
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  if (preference === 'system') return prefersDark ? 'dark' : 'light';
  return preference;
}
