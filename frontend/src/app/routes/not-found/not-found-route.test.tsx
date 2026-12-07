import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { useLanguageStore } from '@/i18n/language-store';

import { NotFoundRoute } from './not-found-route';

describe('NotFoundRoute', () => {
  beforeEach(() => {
    useLanguageStore.setState({ language: 'en' });
  });

  it('explains the dead end and links back to town', () => {
    const router = createMemoryRouter([{ path: '*', element: <NotFoundRoute /> }], {
      initialEntries: ['/nowhere'],
    });
    render(<RouterProvider router={router} />);

    expect(screen.getByRole('heading', { name: 'This street isn’t on the map' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Back to town' })).toHaveAttribute('href', '/');
  });

  it('speaks Russian when Russian is picked', () => {
    useLanguageStore.setState({ language: 'ru' });
    const router = createMemoryRouter([{ path: '*', element: <NotFoundRoute /> }]);
    render(<RouterProvider router={router} />);
    expect(screen.getByRole('link', { name: 'Вернуться в город' })).toBeVisible();
  });
});
