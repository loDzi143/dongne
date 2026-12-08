import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PLACES } from '@/features/locations/data/places';
import { useLanguageStore } from '@/i18n/language-store';

import { PlacesList } from './places-list';

describe('PlacesList', () => {
  beforeEach(() => {
    useLanguageStore.setState({ language: 'ru' });
  });

  it('lists every place with its Korean name and an enabled Enter button', () => {
    render(<PlacesList places={PLACES} onEnter={() => undefined} />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);

    const cafe = items[0];
    const hotel = items[1];
    const store = items[2];
    if (!cafe || !hotel || !store) throw new Error('missing places');
    expect(within(cafe).getByRole('heading')).toHaveTextContent('Кафе');
    expect(within(cafe).getByText('카페')).toHaveAttribute('lang', 'ko');
    expect(within(cafe).getByRole('button', { name: 'Войти: Кафе' })).toBeEnabled();
    expect(within(hotel).getByRole('heading')).toHaveTextContent('Отель');
    expect(within(hotel).getByText('호텔')).toHaveAttribute('lang', 'ko');
    expect(within(hotel).getByRole('button', { name: 'Войти: Отель' })).toBeEnabled();
    expect(within(store).getByRole('heading')).toHaveTextContent('7-Eleven');
    expect(within(store).getByText('세븐일레븐')).toHaveAttribute('lang', 'ko');
    expect(within(store).getByRole('button', { name: 'Войти: 7-Eleven' })).toBeEnabled();
  });

  it('hides the Enter button and shows Exit while the player is inside the cafe', async () => {
    const user = userEvent.setup();
    const onExit = vi.fn();
    render(
      <PlacesList
        places={PLACES}
        currentLocation="cafe"
        onEnter={() => undefined}
        onExit={onExit}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Войти: Кафе' })).not.toBeInTheDocument();
    expect(screen.getByText('Вы здесь')).toBeInTheDocument();

    const exitBtn = screen.getByRole('button', { name: 'Выйти: Кафе' });
    expect(exitBtn).toBeEnabled();
    await user.click(exitBtn);
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('disables Enter and Exit controls during a location transition', () => {
    render(
      <PlacesList
        places={PLACES}
        currentLocation="town"
        isTransitioning
        onEnter={() => undefined}
        onExit={() => undefined}
      />,
    );
    expect(screen.getByRole('button', { name: 'Войти: Кафе' })).toBeDisabled();
  });

  it('follows the interface language', () => {
    useLanguageStore.setState({ language: 'en' });
    render(<PlacesList places={PLACES} onEnter={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Enter: Cafe' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Enter: Hotel' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Enter: 7-Eleven' })).toBeEnabled();
    expect(screen.getByText('세븐일레븐')).toHaveAttribute('lang', 'ko');
  });
});
