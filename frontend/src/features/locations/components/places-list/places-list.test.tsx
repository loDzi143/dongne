import { render, screen, within } from '@testing-library/react';

import { PLACES } from '@/features/locations/data/places';
import { useLanguageStore } from '@/i18n/language-store';

import { PlacesList } from './places-list';

describe('PlacesList', () => {
  beforeEach(() => {
    useLanguageStore.setState({ language: 'ru' });
  });

  it('lists every place with its Korean name and an inactive Enter button', () => {
    render(<PlacesList places={PLACES} />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);

    const cafe = items[0];
    if (!cafe) throw new Error('no cafe');
    expect(within(cafe).getByRole('heading')).toHaveTextContent('Кафе');
    expect(within(cafe).getByText('카페')).toHaveAttribute('lang', 'ko');
    expect(within(cafe).getByRole('button', { name: 'Войти: Кафе' })).toBeDisabled();
  });

  it('enables Enter for open places', () => {
    render(
      <PlacesList
        places={[
          { id: 'x', kind: 'cafe', name: { ru: 'Кафе', en: 'Cafe' }, nameKo: '카페', isOpen: true },
        ]}
        onEnter={() => undefined}
      />,
    );
    expect(screen.getByRole('button', { name: 'Войти: Кафе' })).toBeEnabled();
  });

  it('follows the interface language', () => {
    useLanguageStore.setState({ language: 'en' });
    render(<PlacesList places={PLACES} />);
    expect(screen.getByRole('button', { name: 'Enter: Hotel' })).toBeDisabled();
    expect(screen.getByText('7-Eleven')).toHaveAttribute('lang', 'ko');
  });
});
