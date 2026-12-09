import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { getCharacters } from '@/features/characters/utils/get-characters';
import { NPC_DEFINITIONS } from '@/features/game/world/ambient/npcs/npc-definitions';
import { useLanguageStore } from '@/i18n/language-store';

import { CharactersList } from './characters-list';

describe('CharactersList', () => {
  beforeEach(() => {
    useLanguageStore.setState({ language: 'ru' });
  });

  it('shows all ten residents of the map with a Talk button ready to wire up', () => {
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

  it('starts a talk from a card and marks the neighbour who is already talking', async () => {
    const user = userEvent.setup();
    const onTalk = vi.fn();
    const onHistory = vi.fn();
    const characters = getCharacters(NPC_DEFINITIONS);
    const { rerender } = render(
      <CharactersList characters={characters} onTalk={onTalk} onHistory={onHistory} />,
    );

    await user.click(screen.getByRole('button', { name: 'Поговорить: Ким Минджун' }));
    expect(onTalk).toHaveBeenCalledWith(expect.objectContaining({ id: 'student-minjun' }));
    expect(onHistory).not.toHaveBeenCalled();

    await user.click(screen.getByText(/Второкурсник архитектурного/));
    expect(onHistory).toHaveBeenCalledWith(expect.objectContaining({ id: 'student-minjun' }));
    onHistory.mockClear();

    rerender(
      <CharactersList
        characters={characters}
        phase="dialogue"
        activeNpcId="student-minjun"
        onTalk={onTalk}
        onHistory={onHistory}
      />,
    );
    const minjun = screen.getByText('김민준').closest('article');
    if (!minjun) throw new Error('missing card');
    const talking = within(minjun).getByRole('button', { name: 'Идёт разговор с Ким Минджун' });
    expect(talking).toBeDisabled();
    expect(within(minjun).getByText('Идёт разговор с Ким Минджун')).toBeInTheDocument();
    expect(minjun).toHaveAttribute('data-talk-state', 'talking');
    const other = screen.getByRole('button', { name: 'Поговорить: Ли Соён' });
    expect(other).toBeDisabled();
    expect(other.parentElement?.parentElement).toHaveTextContent('Идёт разговор с Ким Минджун');
    expect(within(minjun).getByText('История диалогов')).toBeInTheDocument();

    await user.click(
      within(minjun).getByRole('button', { name: 'История разговоров: Ким Минджун' }),
    );
    expect(onHistory).toHaveBeenCalledWith(expect.objectContaining({ id: 'student-minjun' }));
  });

  it('keeps the NPC id on each card for future interactions', () => {
    const { container } = render(<CharactersList characters={getCharacters(NPC_DEFINITIONS)} />);
    const ids = [...container.querySelectorAll('[data-npc-id]')].map((el) =>
      el.getAttribute('data-npc-id'),
    );
    expect(ids).toEqual(NPC_DEFINITIONS.map((npc) => npc.id));
  });
});
