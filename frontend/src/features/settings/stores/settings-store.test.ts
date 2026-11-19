import { storageKey } from '@/lib/storage/safe-storage';

import { useSettingsStore } from './settings-store';

describe('useSettingsStore', () => {
  it('has sensible defaults', () => {
    const { theme, showGrid } = useSettingsStore.getState();
    expect(theme).toBe('system');
    expect(showGrid).toBe(true);
  });

  it('persists preferences to localStorage', () => {
    useSettingsStore.getState().setShowGrid(false);
    const raw = window.localStorage.getItem(storageKey('settings'));
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw ?? '{}')).toMatchObject({ state: { showGrid: false, theme: 'system' } });
  });
});
