import { useSettingsStore } from '@/features/settings/stores/settings-store';
import type { ResolvedTheme } from '@/features/settings/types/settings-types';

/** The theme in effect. The player picks light or dark; light is the default. */
export function useResolvedTheme(): ResolvedTheme {
  return useSettingsStore((state) => state.theme);
}
