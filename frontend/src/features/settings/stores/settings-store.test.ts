import { storageKey } from '@/lib/storage/safe-storage';

import { useSettingsStore } from './settings-store';

describe('useSettingsStore', () => {
  it('has sensible defaults', () => {
    const { theme, showGrid } = useSettingsStore.getState();
    expect(theme).toBe('light');
    expect(showGrid).toBe(true);
  });

  it('persists preferences to localStorage', () => {
    useSettingsStore.getState().setShowGrid(false);
    const raw = window.localStorage.getItem(storageKey('settings'));
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw ?? '{}')).toMatchObject({ state: { showGrid: false, theme: 'light' } });
  });

  it('reads an older system theme as light', async () => {
    window.localStorage.setItem(
      storageKey('settings'),
      JSON.stringify({ state: { theme: 'system', showGrid: false }, version: 1 }),
    );
    await useSettingsStore.persist.rehydrate();
    expect(useSettingsStore.getState().theme).toBe('light');
    expect(useSettingsStore.getState().showGrid).toBe(false);
  });
});
