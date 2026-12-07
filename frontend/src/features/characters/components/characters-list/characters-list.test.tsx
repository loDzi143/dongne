import { render, screen, within } from '@testing-library/react';

import { getCharacters } from '@/features/characters/utils/get-characters';
import { NPC_DEFINITIONS } from '@/features/game/world/ambient/npcs/npc-definitions';
import { useLanguageStore } from '@/i18n/language-store';

import { CharactersList } from './characters-list';

describe('CharactersList', () => {
  beforeEach(() => {
    useLanguageStore.setState({ language: 'ru' });
  });

  it('shows all ten residents of the map with an inactive Talk button', () => {
    render(<CharactersList characters={getCharacters(NPC_DEFINITIONS)} />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(10);

    for (const item of items) {
      expect(within(item).getByRole('heading')).toHaveAttribute('lang', 'ko');
      expect(within(item).getByRole('button', { name: /^Поговорить: / })).toBeDisabled();
    }
  });

  it('shows names, roles and bios in English when English is picked', () => {
    useLanguageStore.setState({ language: 'en' });
    render(<CharactersList characters={getCharacters(NPC_DEFINITIONS)} />);
    expect(screen.getByText('Kim Min-jun')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Talk to Kim Min-jun' })).toBeDisabled();
  });

  it('keeps the NPC id on each card for future interactions', () => {
    const { container } = render(<CharactersList characters={getCharacters(NPC_DEFINITIONS)} />);
    const ids = [...container.querySelectorAll('[data-npc-id]')].map((el) =>
      el.getAttribute('data-npc-id'),
    );
    expect(ids).toEqual(NPC_DEFINITIONS.map((npc) => npc.id));
  });
});
