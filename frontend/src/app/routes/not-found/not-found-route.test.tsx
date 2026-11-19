import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { NotFoundRoute } from './not-found-route';

describe('NotFoundRoute', () => {
  it('explains the dead end and links back to town', () => {
    const router = createMemoryRouter([{ path: '*', element: <NotFoundRoute /> }], {
      initialEntries: ['/nowhere'],
    });
    render(<RouterProvider router={router} />);

    expect(screen.getByRole('heading', { name: 'This street isn’t on the map' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Back to town' })).toHaveAttribute('href', '/');
  });
});
