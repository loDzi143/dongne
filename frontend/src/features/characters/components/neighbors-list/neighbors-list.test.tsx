import { render, screen } from '@testing-library/react';

import { NeighborsList } from './neighbors-list';

describe('NeighborsList', () => {
  it('shows an empty state when nobody lives here yet', () => {
    render(<NeighborsList neighbors={[]} />);
    expect(screen.getByText('No one has moved in yet')).toBeInTheDocument();
  });

  it('lists neighbors', () => {
    render(
      <NeighborsList
        neighbors={[{ id: 'm', nameKo: '민지', nameEn: 'Minji', role: 'Runs the corner café' }]}
      />,
    );
    expect(screen.getByRole('listitem')).toHaveTextContent('Minji');
    expect(screen.getByText('민지')).toHaveAttribute('lang', 'ko');
  });
});
