import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { useLanguageStore } from '@/i18n/language-store';

import { LanguageSwitch } from './language-switch';

describe('LanguageSwitch', () => {
  beforeEach(() => {
    useLanguageStore.setState({ language: 'ru' });
  });

  it('starts in Russian and switches to English', async () => {
    render(<LanguageSwitch />);
    expect(screen.getByRole('radiogroup', { name: 'Язык' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Русский' })).toBeChecked();

    await userEvent.click(screen.getByRole('radio', { name: 'English' }));
    expect(useLanguageStore.getState().language).toBe('en');
    expect(screen.getByRole('radiogroup', { name: 'Language' })).toBeInTheDocument();
  });
});
