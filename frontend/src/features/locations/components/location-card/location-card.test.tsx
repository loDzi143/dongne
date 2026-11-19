import { render, screen } from '@testing-library/react';

import { LocationCard } from './location-card';

describe('LocationCard', () => {
  it('invites the player to pick a place when nothing is selected', () => {
    render(<LocationCard location={null} />);
    expect(screen.getByText('No place selected')).toBeInTheDocument();
  });

  it('shows the selected place', () => {
    render(
      <LocationCard
        location={{ id: 'cafe', nameKo: '카페', nameEn: 'Corner café', description: 'Warm.' }}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Corner café' })).toBeInTheDocument();
    expect(screen.getByText('카페')).toHaveAttribute('lang', 'ko');
  });
});
