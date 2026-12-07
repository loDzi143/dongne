import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { useSettingsStore } from '@/features/settings/stores/settings-store';
import { useLanguageStore } from '@/i18n/language-store';

import { ThemeSwitch } from './theme-switch';

describe('ThemeSwitch', () => {
  beforeEach(() => {
    useLanguageStore.setState({ language: 'ru' });
    useSettingsStore.setState({ theme: 'light' });
  });

  it('starts on light and switches to dark', async () => {
    render(<ThemeSwitch />);
    expect(screen.getByRole('radiogroup', { name: 'Тема' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Светлая' })).toBeChecked();

    await userEvent.click(screen.getByRole('radio', { name: 'Тёмная' }));
    expect(useSettingsStore.getState().theme).toBe('dark');
    expect(screen.getByRole('radio', { name: 'Тёмная' })).toBeChecked();
  });
});
